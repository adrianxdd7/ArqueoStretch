// =========================================================================
// ArqueoStretch - js/shape-extractor.js
//
// Extracción de forma (pintura vs. soporte)
//
// Clasificador supervisado de máxima verosimilitud (Montero Ruiz et al.,
// 1998; Rogerio-Candelera & Élez Villar, Altamira): el usuario marca zonas
// de pintura y de soporte con TrainingMarker, y el worker entrena una
// gaussiana por clase y clasifica cada píxel según a cuál se parece más.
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

export const ShapeExtractor = {
    shapeConstants: null,
    probability: null,   // Uint8Array a resolución de previsualización, 0-255
    width: 0,
    height: 0,
    computing: false,
    threshold: 0.5,

    // Limpieza morfológica: quita motas sueltas de la máscara ya recortada
    // por el umbral. cleanedMask es 0/255 por píxel, a la misma resolución
    // que probability; se recalcula cada vez que cambian el umbral o el
    // radio, porque ambos cambian la máscara de entrada de la apertura.
    cleanupEnabled: false,
    cleaning: false,
    morphRadius: 2,
    cleanedMask: null,

    // Constantes de color (matriz M + medias) activas en el momento de
    // entrenar, para poder reproducir la misma transformación sobre los
    // píxeles en bruto de la exportación a resolución completa. null si el
    // filtro activo era estructural (DoG / máscara de enfoque), que no
    // transforma el color.
    trainedColorConstants: null,

    init() {
        el('calcShapeBtn').addEventListener('click', () => this.compute());
        el('shapeOverlayToggle').addEventListener('change', (e) => this.setOverlayVisible(e.target.checked));
        el('shapeThreshold').addEventListener('input', () => this.onThresholdChange());
        el('exportShapeProbBtn').addEventListener('click', () => this.exportProbability());
        el('exportShapeSilhouetteBtn').addEventListener('click', () => this.exportSilhouette());
        el('exportShapeContourBtn').addEventListener('click', () => this.exportContour());
        el('morphCleanupToggle').addEventListener('change', (e) => this.onCleanupToggle(e.target.checked));
        el('morphRadius').addEventListener('input', () => this.onMorphRadiusChange());
        this.onThresholdChange();
        this.onMorphRadiusChange();
    },

    reset() {
        this.shapeConstants = null;
        this.probability = null;
        this.width = 0;
        this.height = 0;
        this.computing = false;
        this.cleaning = false;
        this.cleanedMask = null;
        this.trainedColorConstants = null;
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
        if (!UIController.currentProcessedData) {
            UIController.updateStatus("Espera a que termine el realce antes de calcular la clasificación.", "warn");
            return;
        }
        if (!TrainingMarker.regions.pintura.length || !TrainingMarker.regions.soporte.length) {
            UIController.updateStatus("Marca al menos una zona de pintura y una de soporte antes de calcular.", "warn");
            return;
        }
        if (this.computing) return;
        this.computing = true;
        el('calcShapeBtn').disabled = true;
        UIController.updateStatus("Clasificando pintura y soporte", "busy");

        // Se entrena y clasifica sobre la imagen YA REALZADA (el mismo
        // espacio de color que ve la persona y sobre el que dibuja las
        // zonas de entrenamiento), no sobre el RGB en bruto de la foto. El
        // estiramiento por descorrelación existe precisamente para separar
        // colores que en la foto original son casi idénticos; entrenar el
        // clasificador con el RGB original deshace ese trabajo, y era la
        // causa de que zonas marcadas como soporte salieran clasificadas
        // como pintura.
        const processedData = UIController.currentProcessedData;
        const bufferCopy = new Uint8ClampedArray(processedData.data.length);
        bufferCopy.set(processedData.data);

        // Los filtros estructurales (DoG / máscara de enfoque) son un
        // efecto de GPU en tiempo real que nunca se "hornea" en los
        // píxeles, así que currentProcessedData ya es el original sin
        // transformar y no hay ninguna transformación de color que
        // reproducir luego en la exportación a resolución completa.
        const isStructural = (UIController.getActiveFilter() === 'dog' || UIController.getActiveFilter() === 'unsharp_mask');
        this.trainedColorConstants = isStructural ? null : UIController.currentConstants;

        ProcessingController.worker.postMessage({
            type: 'shape',
            imgData: { width: processedData.width, height: processedData.height, data: bufferCopy },
            regions: TrainingMarker.regions,
            version: ProcessingController.imageVersion
        }, [bufferCopy.buffer]);
    },

    handleWorkerMessage(data) {
        this.computing = false;
        el('calcShapeBtn').disabled = false;

        if (data.error) {
            UIController.updateStatus("No se pudo clasificar la imagen: " + data.error, "error");
            return;
        }
        // Resultado de una imagen o resolución ya descartada.
        if (data.version !== ProcessingController.imageVersion) return;

        this.shapeConstants = data.shapeConstants;
        this.probability = data.probability;
        this.width = data.width;
        this.height = data.height;

        const c = this.shapeConstants.classes;
        const total = this.shapeConstants.nTotal || 1;
        const pctPintura = Math.round(100 * this.shapeConstants.nPintura / total);
        const pctAmbiguous = Math.round(100 * (this.shapeConstants.nAmbiguous || 0) / total);

        let confidenceNote;
        if (pctAmbiguous < 5) {
            confidenceNote = `Solo un ${pctAmbiguous} % de los píxeles quedó en zona ambigua: las dos clases están bien separadas.`;
        } else if (pctAmbiguous < 15) {
            confidenceNote = `Un ${pctAmbiguous} % de los píxeles quedó en zona ambigua, esperable en bordes y transiciones.`;
        } else {
            confidenceNote = `Un ${pctAmbiguous} % de los píxeles quedó en zona ambigua, más de lo habitual. Añade más zonas de entrenamiento, sobre todo con tonos intermedios (sombras, transiciones, veta de roca), y vuelve a calcular.`;
        }

        el('shapeStatus').textContent =
            `Clasificación lista. Entrenada con ${c.pintura.n} píxeles de pintura y ${c.soporte.n} de soporte. ` +
            `Un ${pctPintura} % de los píxeles resultó más parecido a pintura que a soporte. ${confidenceNote}`;

        ['exportShapeProbBtn', 'exportShapeSilhouetteBtn', 'exportShapeContourBtn'].forEach(id => { el(id).disabled = false; });
        el('shapeOverlayToggle').disabled = false;
        el('shapeOverlayToggle').checked = true;
        el('morphCleanupToggle').disabled = false;
        this.setOverlayVisible(true);
        this.cleanedMask = null;
        if (this.cleanupEnabled) this.computeCleanedMask();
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
        } else if (this.probability && !el('shapeOverlayCanvas').classList.contains('hidden')) {
            this.drawOverlay();
        }
    },

    /**
     * Envía el mapa de probabilidad ya calculado al worker para recortarlo
     * por umbral y limpiarlo con una apertura morfológica. No hace falta
     * volver a clasificar: solo se toca la máscara binaria resultante.
     */
    computeCleanedMask() {
        if (!this.probability || !ProcessingController.worker || this.cleaning) return;
        this.cleaning = true;
        const probCopy = this.probability.slice();
        ProcessingController.worker.postMessage({
            type: 'shape_clean',
            probability: probCopy,
            width: this.width,
            height: this.height,
            threshold: this.threshold,
            radius: this.morphRadius,
            version: ProcessingController.imageVersion
        }, [probCopy.buffer]);
    },

    handleCleanupMessage(data) {
        this.cleaning = false;
        if (data.error || data.version !== ProcessingController.imageVersion) return;
        this.cleanedMask = data.mask;
        if (this.cleanupEnabled && !el('shapeOverlayCanvas').classList.contains('hidden')) this.drawOverlay();
    },

    setOverlayVisible(visible) {
        const canvas = el('shapeOverlayCanvas');
        if (visible && this.probability) {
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
        canvas.width = this.width;
        canvas.height = this.height;
        const ctx = canvas.getContext('2d');
        const imgData = ctx.createImageData(this.width, this.height);
        const out = imgData.data;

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
                out[d + 3] = (p >= t) ? Math.round(90 + (p / 255) * 140) : Math.round((p / 255) * 55);
            }
        }
        ctx.putImageData(imgData, 0, 0);
    },

    suffixedFileName(extension, suffix) {
        const full = ExportManager.getFileName(extension);
        return full.replace(new RegExp('\\.' + extension + '$'), '_' + suffix + '.' + extension);
    },

    async exportProbability() {
        if (!this.shapeConstants || !UIController.sourceBlob) return;
        try {
            UIController.updateStatus("Exportando el mapa de probabilidad", "busy", { toast: true });
            const blob = await ProcessingController.exportFullResolution({
                blob: UIController.sourceBlob,
                kind: 'shape_probability',
                shapeConstants: this.shapeConstants,
                colorConstants: this.trainedColorConstants
            });
            ExportManager.downloadBlob(blob, this.suffixedFileName('png', 'probabilidad'));
            UIController.updateStatus("Exportado", "ok", { toast: true });
        } catch (err) {
            UIController.updateStatus("No se pudo exportar el mapa de probabilidad: " + (err.message || err), "error");
        }
    },

    async exportSilhouette() {
        if (!this.shapeConstants || !UIController.sourceBlob) return;
        try {
            UIController.updateStatus("Exportando la silueta recortada", "busy", { toast: true });
            const blob = await ProcessingController.exportFullResolution({
                blob: UIController.sourceBlob,
                kind: 'shape_silhouette',
                shapeConstants: this.shapeConstants,
                colorConstants: this.trainedColorConstants,
                shapeThreshold: this.threshold,
                cleanupEnabled: this.cleanupEnabled,
                morphRadius: this.morphRadius,
                previewWidth: this.width
            });
            ExportManager.downloadBlob(blob, this.suffixedFileName('png', 'silueta'));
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
        try {
            // Con la limpieza activada, el contorno traza la máscara ya
            // recortada y limpia (0/255) en vez del mapa continuo: así el
            // SVG no lleva las mismas motas que la apertura ya quitó de la
            // silueta. Sin máscara limpia disponible, se traza el mapa
            // continuo de siempre.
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
