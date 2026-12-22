// =========================================================================
// ArqueoStretch - js/shape-extractor.js
//
// Extracción de forma (pintura vs. soporte)
//
// Clasificador supervisado de máxima verosimilitud (Montero Ruiz et al.,
// 1998; Rogerio-Candelera & Élez Villar, Altamira): el usuario marca zonas
// de pintura y de soporte con TrainingMarker, y el worker entrena una
// gaussiana por clase de forma predeterminada. El modo experimental
// opcional ajusta un perfil por muestra de roca, conservando el de pintura.
// Sustituye por completo al k-medias no supervisado de versiones
// anteriores, que adivinaba solo cuál de sus dos grupos llamar "pintura" y
// fallaba en encuadres cerrados con soporte de tono parecido al pigmento.
//
// El resultado sigue sin ser una decisión binaria por píxel: se expresa
// como probabilidad continua (0-1), y el umbral para una silueta o un
// contorno es una elección de quien exporta, no del clasificador. Ver el
// manual técnico en la interfaz para la referencia bibliográfica.
// =========================================================================
import { el } from './dom.js';
import { UIController } from './ui-controller.js';
import { ProcessingController } from './processing-controller.js';
import { TrainingMarker } from './training-marker.js';
import { ExportManager } from './export-manager.js';
import { TraceTools } from './trace-tools.js';
import { reviewRows } from './trace-geometry.js';

export const ShapeExtractor = {
    shapeConstants: null,
    probability: null,   // Uint8Array a resolución de previsualización, 0-255
    width: 0,
    height: 0,
    computing: false,
    sampleRevision: 0,
    threshold: 0.5,

    // Limpieza morfológica: quita motas sueltas de la máscara ya recortada
    // por el umbral. cleanedMask es 0/255 por píxel, a la misma resolución
    // que probability; se recalcula cada vez que cambian el umbral o el
    // radio, porque ambos cambian la máscara de entrada de la apertura.
    cleanupEnabled: false,
    cleanupRevision: 0,
    cleaning: null,
    morphRadius: 2,
    cleanedMask: null,

    init() {
        el('calcShapeBtn').addEventListener('click', () => this.compute());
        el('multiSupport').addEventListener('change', () => {
            this.samplesChanged('Ha cambiado el método. Vuelve a calcular la clasificación.');
        });
        el('shapeOverlayToggle').addEventListener('change', (e) => {
            if (TraceTools.reviewing) TrainingMarker.setMode(null);
            this.setOverlayVisible(e.target.checked);
            TrainingMarker.redraw();
        });
        el('shapeThreshold').addEventListener('input', () => this.onThresholdChange());
        el('exportShapeProbBtn').addEventListener('click', () => this.exportProbability());
        el('exportShapeSilhouetteBtn').addEventListener('click', () => this.exportSilhouette());
        el('exportShapeContourBtn').addEventListener('click', () => this.exportContour());
        el('morphCleanupToggle').addEventListener('change', (e) => this.onCleanupToggle(e.target.checked));
        el('morphRadius').addEventListener('input', () => this.onMorphRadiusChange());
        this.onThresholdChange();
        this.onMorphRadiusChange();
    },

    samplesChanged(message = 'Las muestras han cambiado. Vuelve a calcular la clasificación.') {
        if (!this.computing && !this.shapeConstants) return;
        const wasComputing = this.computing;
        this.reset();
        el('shapeStatus').textContent = message;
        if (wasComputing && !ProcessingController.busy && !ExportManager.exporting) {
            UIController.updateStatus('Listo', 'ok');
        }
    },

    reset() {
        if (TraceTools.reviewing) TrainingMarker.setMode(null);
        if (el('traceReview')) el('traceReview').disabled = true;
        el('trainingOverlay')?.querySelector('.clip-box')?.remove();
        this.sampleRevision++;
        this.shapeConstants = null;
        this.probability = null;
        this.width = 0;
        this.height = 0;
        this.computing = false;
        this.cleanupRevision++;
        this.cleaning = null;
        this.cleanedMask = null;
        const overlay = el('shapeOverlayCanvas');
        overlay.width = overlay.height = 0;
        el('calcShapeBtn').disabled = false;
        el('shapeStatus').textContent = "Todavía no se ha calculado ninguna clasificación para esta imagen.";
        el('shapeOverlayToggle').checked = false;
        el('shapeOverlayToggle').disabled = true;
        el('morphCleanupToggle').disabled = true;
        ['exportShapeProbBtn', 'exportShapeSilhouetteBtn', 'exportShapeContourBtn'].forEach(id => { el(id).disabled = true; });
        this.setOverlayVisible(false);
    },

    compute() {
        if (!UIController.currentOriginalData || !ProcessingController.worker) {
            UIController.updateStatus("Carga primero una imagen.", "warn");
            return;
        }
        if (!TrainingMarker.regions.pintura.length || !TrainingMarker.regions.soporte.length) {
            UIController.updateStatus("Marca al menos una zona de pintura y una de soporte antes de calcular.", "warn");
            return;
        }
        if (this.computing) return;
        this.computing = true;
        TrainingMarker.setMode(null);
        el('calcShapeBtn').disabled = true;
        UIController.updateStatus("Clasificando pintura y soporte", "busy");

        const originalData = UIController.currentOriginalData;
        const bufferCopy = new Uint8ClampedArray(originalData.data.length);
        bufferCopy.set(originalData.data);

        ProcessingController.worker.postMessage({
            type: 'shape',
            imgData: { width: originalData.width, height: originalData.height, data: bufferCopy },
            regions: TrainingMarker.regions,
            multiSupport: el('multiSupport').checked,
            sampleRevision: this.sampleRevision,
            version: ProcessingController.imageVersion
        }, [bufferCopy.buffer]);
    },

    handleWorkerMessage(data) {
        if (data.version !== ProcessingController.imageVersion ||
            data.sampleRevision !== this.sampleRevision) return;
        this.computing = false;
        el('calcShapeBtn').disabled = false;

        if (data.error) {
            if (data.code === 'small-support') {
                const message = 'Cada muestra de roca necesita al menos 9 píxeles. Amplía la marca o desactiva Soporte multicolor.';
                el('shapeStatus').textContent = message;
                UIController.updateStatus(message, 'warn');
                return;
            }
            UIController.updateStatus("No se pudo clasificar la imagen: " + data.error, "error");
            return;
        }
        this.shapeConstants = data.shapeConstants;
        this.probability = data.probability;
        this.width = data.width;
        this.height = data.height;

        const c = this.shapeConstants.classes;
        const total = this.shapeConstants.nTotal || 1;
        const pctPintura = Math.round(100 * this.shapeConstants.nPintura / total);
        const pctAmbiguous = Math.round(100 * (this.shapeConstants.nAmbiguous || 0) / total);

        const pctUnknown = Math.round(100 * this.shapeConstants.nUnknown / total);
        el('shapeStatus').textContent =
            `Muestras de pintura y soporte de ${c.pintura.n} y ${c.soporte.n} píxeles. ` +
            `Un ${pctPintura} % se parece más a pintura. Un ${pctAmbiguous} % es ambiguo. ` +
            `Un ${pctUnknown} % queda sin clasificar por alejarse de ambas muestras. ` +
            (this.shapeConstants.nUnknown ? "Revisa las zonas de entrenamiento si faltan tonos." : "");

        ['exportShapeProbBtn', 'exportShapeSilhouetteBtn', 'exportShapeContourBtn'].forEach(id => { el(id).disabled = false; });
        el('shapeOverlayToggle').disabled = false;
        el('shapeOverlayToggle').checked = true;
        el('traceReview').disabled = false;
        TrainingMarker.redraw();
        el('morphCleanupToggle').disabled = false;
        this.cleanedMask = null;
        if (this.cleanupEnabled) this.computeCleanedMask();
        this.setOverlayVisible(true);
        UIController.updateStatus("Listo", "ok");
    },

    onThresholdChange() {
        const pct = parseInt(el('shapeThreshold').value, 10) || 50;
        this.threshold = pct / 100;
        el('shapeThresholdValue').textContent = pct + ' %';
        if (this.cleanupEnabled && this.probability) { this.computeCleanedMask(); return; }
        if (this.probability && !el('shapeOverlayCanvas').classList.contains('hidden')) this.drawOverlay();
    },

    onMorphRadiusChange() {
        const px = parseInt(el('morphRadius').value, 10) || 0;
        this.morphRadius = px;
        el('morphRadiusValue').textContent = px + ' px';
        if (this.cleanupEnabled && this.probability) this.computeCleanedMask();
    },

    onCleanupToggle(checked) {
        this.cleanupEnabled = checked;
        if (checked && this.probability) {
            this.computeCleanedMask();
        } else {
            this.cleanupRevision++;
            this.cleanedMask = null;
            el('exportShapeContourBtn').disabled = !this.probability;
            this.setOverlayVisible(el('shapeOverlayToggle').checked);
        }
    },

    /**
     * Envía el mapa de probabilidad ya calculado al worker para recortarlo
     * por umbral y limpiarlo con una apertura morfológica. No hace falta
     * volver a clasificar: solo se toca la máscara binaria resultante.
     */
    computeCleanedMask() {
        if (!this.cleanupEnabled || !this.probability) return;
        this.cleanupRevision++;
        this.cleanedMask = null;
        el('exportShapeContourBtn').disabled = true;
        el('shapeOverlayCanvas').classList.add('hidden');
        // Mientras trabaja el procesador basta con recordar la última revisión.
        // Solo se copia el mapa al enviar la siguiente petición.
        if (this.cleaning === null) this.sendCleanup();
    },

    sendCleanup() {
        this.cleaning = this.cleanupRevision;
        try {
            const probability = this.probability.slice();
            ProcessingController.worker.postMessage({
                type: 'shape_clean', request: this.cleaning, probability,
                width: this.width, height: this.height,
                threshold: this.threshold, radius: this.morphRadius,
                version: ProcessingController.imageVersion
            }, [probability.buffer]);
        } catch {
            this.cleanupFailed();
        }
    },

    cleanupFailed() {
        this.cleaning = null;
        UIController.updateStatus("No se pudo limpiar la máscara.", "error");
    },

    handleCleanupMessage(data) {
        if (data.version !== ProcessingController.imageVersion ||
            this.cleaning === null || data.request !== this.cleaning) return;
        this.cleaning = null;
        if (!this.cleanupEnabled || !this.probability) return;
        if (data.request !== this.cleanupRevision) return this.sendCleanup();
        if (data.error || data.width !== this.width || data.height !== this.height ||
            data.mask?.length !== this.width * this.height) return this.cleanupFailed();
        this.cleanedMask = data.mask;
        el('exportShapeContourBtn').disabled = false;
        this.setOverlayVisible(el('shapeOverlayToggle').checked);
    },

    setOverlayVisible(visible) {
        const canvas = el('shapeOverlayCanvas');
        if (visible && this.probability && (!this.cleanupEnabled || this.cleanedMask)) {
            this.drawOverlay();
            canvas.classList.remove('hidden');
        } else {
            canvas.classList.add('hidden');
        }
    },

    /**
     * Dibuja el mapa de calor sobre un lienzo transparente colocado encima
     * del visor (hereda el encaje del resto de capas de .stage__inner). Los
     * píxeles por encima del umbral elegido se resaltan más: es una guía
     * visual para decidir el corte, no una frontera que imponga el propio
     * mapa.
     */
    drawOverlay() {
        const canvas = el('shapeOverlayCanvas');
        if (!this.probability || !this.width || !this.height) return;
        if (canvas.width !== this.width) canvas.width = this.width;
        if (canvas.height !== this.height) canvas.height = this.height;
        const ctx = canvas.getContext('2d');
        const imgData = ctx.createImageData(this.width, this.height);
        const out = imgData.data;
        const reviewing = TraceTools.visible;

        // Con la limpieza activada se muestra la máscara ya recortada y
        // limpia (0/255), para poder ver de un vistazo qué motas ha
        // quitado la apertura. Sin limpieza, el degradado continuo de
        // siempre, que sirve para elegir el umbral.
        if (this.cleanupEnabled && this.cleanedMask) {
            const mask = this.cleanedMask;
            for (let i = 0; i < mask.length; i++) {
                const d = i * 4;
                out[d] = 98; out[d + 1] = 201; out[d + 2] = 191;
                out[d + 3] = mask[i] ? 190 : 0;
            }
        } else {
            const prob = this.probability;
            const t = Math.round(this.threshold * 255);
            for (let i = 0; i < prob.length; i++) {
                const p = prob[i];
                const d = i * 4;
                out[d] = 98; out[d + 1] = 201; out[d + 2] = 191; // mismo acento cian de la interfaz
                out[d + 3] = (p >= t) ? Math.round(90 + (p / 255) * 140) : reviewing ? 0 : Math.round((p / 255) * 55);
            }
        }
        if (reviewing) {
            const apply = reviewRows(TraceTools.edits, this.width, this.height);
            for (let y=0; y<this.height; y++) {
                const row = out.subarray(y*this.width*4, (y+1)*this.width*4);
                apply(row, y, true);
            }
        }
        ctx.putImageData(imgData, 0, 0);
    },

    suffixedFileName(extension, suffix) {
        const full = ExportManager.getFileName(extension);
        const count = this.shapeConstants?.classes.soporte.profiles?.length;
        if (suffix !== 'probabilidad') {
            suffix += '_umbral' + Math.round(this.threshold * 100);
            if (this.cleanupEnabled) suffix += '_radio' + this.morphRadius;
        }
        if (count) suffix += '_multicolor' + count;
        return full.replace(new RegExp('\\.' + extension + '$'), '_' + suffix + '.' + extension);
    },

    async exportProbability() {
        if (!this.shapeConstants || !UIController.sourceBlob) return;
        try {
            const name = this.suffixedFileName('png', 'probabilidad');
            UIController.updateStatus("Exportando el mapa de probabilidad", "busy", { toast: true });
            const blob = await ProcessingController.exportFullResolution({
                blob: UIController.sourceBlob,
                kind: 'shape_probability',
                shapeConstants: this.shapeConstants
            });
            ExportManager.downloadBlob(blob, name);
            UIController.updateStatus("Exportado", "ok", { toast: true });
        } catch (err) {
            UIController.updateStatus("No se pudo exportar el mapa de probabilidad: " + (err.message || err), "error");
        }
    },

    async exportSilhouette(edits = null) {
        if (!this.shapeConstants || !UIController.sourceBlob) return;
        try {
            const name = this.suffixedFileName('png', edits ? 'calco_revisado' : 'silueta');
            UIController.updateStatus("Exportando la silueta recortada", "busy", { toast: true });
            const blob = await ProcessingController.exportFullResolution({
                blob: UIController.sourceBlob,
                kind: 'shape_silhouette',
                edits,
                shapeConstants: this.shapeConstants,
                shapeThreshold: this.threshold,
                cleanupEnabled: this.cleanupEnabled,
                morphRadius: this.morphRadius,
                previewWidth: this.width
            });
            ExportManager.downloadBlob(blob, name);
            UIController.updateStatus("Exportado", "ok", { toast: true });
        } catch (err) {
            UIController.updateStatus("No se pudo exportar la silueta: " + (err.message || err), "error");
        }
    },

    /**
     * Contorno vectorial (marching squares) sobre el mapa ya calculado, a la
     * resolución de la vista previa: para un calco de referencia no hace
     * falta precisión submilimétrica, y así se evita trazar cientos de
     * millones de celdas en el propio navegador. Si hace falta más detalle,
     * sube la resolución de trabajo en el panel «Vista previa» y vuelve a
     * calcular la clasificación antes de exportar el contorno.
     */
    exportContour() {
        if (!this.probability || !this.width || !this.height) return;
        if (this.cleanupEnabled && !this.cleanedMask) return;
        try {
            // Con la limpieza activada, el contorno traza la máscara ya
            // recortada y limpia (0/255) en vez del mapa continuo: así el
            // SVG no lleva las mismas motas que la apertura ya quitó de la
            // silueta. El mapa continuo solo se usa sin limpieza.
            const useCleaned = this.cleanupEnabled && this.cleanedMask;
            const svg = useCleaned
                ? this.traceContourSvg(this.cleanedMask, 127.5)
                : this.traceContourSvg(this.probability, this.threshold * 255);
            const blob = new Blob([svg], { type: 'image/svg+xml' });
            ExportManager.downloadBlob(blob, this.suffixedFileName('svg', 'contorno'));
        } catch (err) {
            UIController.updateStatus("No se pudo generar el contorno: " + (err.message || err), "error");
        }
    },

    /**
     * Marching squares clásico de 16 casos con interpolación en los bordes
     * de celda. Los segmentos no se cosen en un único trazado: cada uno se
     * escribe como un subtrazado "M...L..." independiente. El SVG resultante
     * es igual de válido y de preciso; un programa de vectores como
     * Illustrator o Inkscape puede unir los segmentos con su propia
     * herramienta si se necesita una sola línea continua.
     *
     * source es el mapa 0-255 a trazar (la probabilidad continua o la
     * máscara ya limpia) y t el corte en esa misma escala 0-255.
     */
    traceContourSvg(source, t) {
        const w = this.width, h = this.height, prob = source;
        const val = (x, y) => prob[y * w + x];

        const interp = (v0, v1, x0, y0, x1, y1) => {
            const denom = v1 - v0;
            const f = Math.abs(denom) > 1e-6 ? (t - v0) / denom : 0.5;
            const c = Math.max(0, Math.min(1, f));
            return [x0 + (x1 - x0) * c, y0 + (y1 - y0) * c];
        };

        const parts = [];
        for (let y = 0; y < h - 1; y++) {
            for (let x = 0; x < w - 1; x++) {
                const a = val(x, y), b = val(x + 1, y), c = val(x + 1, y + 1), d = val(x, y + 1);
                const ca = a >= t ? 1 : 0, cb = b >= t ? 1 : 0, cc = c >= t ? 1 : 0, cd = d >= t ? 1 : 0;
                const caseIdx = (ca << 3) | (cb << 2) | (cc << 1) | cd;
                if (caseIdx === 0 || caseIdx === 15) continue;

                const top = () => interp(a, b, x, y, x + 1, y);
                const right = () => interp(b, c, x + 1, y, x + 1, y + 1);
                const bottom = () => interp(d, c, x, y + 1, x + 1, y + 1);
                const left = () => interp(a, d, x, y, x, y + 1);

                const seg = (p1, p2) => {
                    parts.push(`M${p1[0].toFixed(1)} ${p1[1].toFixed(1)} L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`);
                };

                switch (caseIdx) {
                    case 1: seg(left(), bottom()); break;
                    case 2: seg(bottom(), right()); break;
                    case 3: seg(left(), right()); break;
                    case 4: seg(top(), right()); break;
                    case 5: seg(top(), left()); seg(bottom(), right()); break;
                    case 6: seg(top(), bottom()); break;
                    case 7: seg(top(), left()); break;
                    case 8: seg(top(), left()); break;
                    case 9: seg(top(), bottom()); break;
                    case 10: seg(top(), right()); seg(left(), bottom()); break;
                    case 11: seg(top(), right()); break;
                    case 12: seg(left(), right()); break;
                    case 13: seg(bottom(), right()); break;
                    case 14: seg(left(), bottom()); break;
                }
            }
        }

        return '<?xml version="1.0" encoding="UTF-8"?>\n' +
            `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n` +
            `<path d="${parts.join(' ')}" fill="none" stroke="#000000" stroke-width="1" stroke-linecap="round"/>\n` +
            `</svg>\n`;
    }
};
