// =========================================================================
// ArqueoStretch - js/export-manager.js
//
// Exportación
//
// PNG y TIFF comparten las mismas filas RGB en el worker. JPEG se
// recodifica a partir del PNG y queda sujeto al límite del canvas.
import { el } from './dom.js';
import { UIController } from './ui-controller.js';
import { ProcessingController } from './processing-controller.js';
import { RoiSelector } from './roi-selector.js';
import { GPSManager } from './gps-manager.js';
import { structuralScales } from '../worker/structural-filters.js';
import { TIFF_SIZE_ERROR } from '../worker/tiff-writer.js';

const JPEG_QUALITY = 0.98;
// Revisión de las fórmulas de exportación, independiente de APP_VERSION.
const ALGORITHM_VERSION = 1;

export const ExportManager = {
    exporting: false,

    getFileName(extension) {
        let baseName = el('exportProjectName').value.trim();
        if (!baseName) {
            const now = new Date();
            const pad = num => String(num).padStart(2, '0');
            const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
            baseName = `${dateStr}_${UIController.getActiveFilter().toUpperCase()}`;
        }
        // Se descomponen los acentos antes de filtrar, para que "Peña Escrita"
        // sea "Pena_Escrita" y no "Pe_a_Escrita".
        return baseName
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9_\-]/g, '_')
            .replace(/_{2,}/g, '_')
            .slice(0, 120) + '.' + extension;
    },

    downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = filename;
        link.href = url;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
    },

    /**
     * Comprueba si el navegador puede manejar un lienzo de ese tamaño.
     * En vez de dar por buena una cifra fija —que envejece: Safari de iOS
     * pasó de 16,7 a 67 millones de píxeles en iOS 18— se prueba de verdad
     * y se mira si el resultado se puede leer.
     */
    canvasCanHandle(w, h) {
        if (w <= 0 || h <= 0) return false;
        try {
            const probe = document.createElement('canvas');
            probe.width = w;
            probe.height = h;
            const ctx = probe.getContext('2d');
            if (!ctx) return false;
            ctx.fillStyle = '#010203';
            ctx.fillRect(w - 1, h - 1, 1, 1);
            const px = ctx.getImageData(w - 1, h - 1, 1, 1).data;
            const ok = (px[0] === 1 && px[1] === 2 && px[2] === 3);
            probe.width = probe.height = 0;
            return ok;
        } catch (err) {
            return false;
        }
    },

    async exportDocument() {
        if (this.exporting) {
            UIController.updateStatus("Ya hay una exportación en marcha.", "warn");
            return;
        }
        if (!UIController.currentOriginalData || !UIController.sourceBlob) {
            UIController.updateStatus("No hay ninguna imagen cargada todavía.", "warn");
            return;
        }

        const exportImg = el('exportImgCheck').checked;
        const exportJson = el('exportJsonCheck').checked;

        if (!exportImg && !exportJson) {
            UIController.updateStatus("Marca al menos una casilla: imagen o parámetros.", "warn");
            return;
        }

        if (UIController.processingPending()) {
            UIController.updateStatus("Espera a que termine el cálculo antes de exportar.", "warn");
            return;
        }
        this.exporting = true;
        el('saveBtn').disabled = true;

        try {
            // Congelar opciones y parámetros antes de esperar al worker.
            const output = exportImg ? this.outputSettings() : null;
            const parameters = exportJson ? this.buildParameters(output) : null;
            const name = this.getFileName('json');
            if (output) await this.exportImage(output);
            if (parameters) this.downloadBlob(parameters, name);
            UIController.updateStatus("Exportado", "ok", { toast: true });
        } catch (err) {
            UIController.updateStatus(err.message === TIFF_SIZE_ERROR ? err.message :
                "No se pudo completar la exportación: " + (err.message || err), "error");
        } finally {
            this.exporting = false;
            UIController.syncExportButton();
        }
    },

    outputSettings() {
        const mode = el('exportFormatSelect').value;
        const mimeType = el('formatSelect').value;
        const { width, height } = UIController.sourceSize;
        const output = { mode, mimeType, width: mode === 'combined' ? 2 * width : width, height };
        if (mimeType === 'image/jpeg') output.quality = JPEG_QUALITY;
        return output;
    },

    async exportImage({ mode, mimeType, width, height }) {
        if (mimeType === 'image/jpeg') return this.exportJpeg(mode, width, height);
        UIController.updateStatus(`Exportando a ${width} × ${height} px`, "busy", { toast: true });
        const name = this.getFileName(mimeType === 'image/tiff' ? 'tif' : 'png');
        const blob = await this.renderBlob(mode, mimeType);
        this.downloadBlob(blob, name);
    },

    async exportJpeg(mode, outW, H) {
        if (!this.canvasCanHandle(outW, H)) {
            throw new Error(
                `este navegador no puede generar un JPEG de ${outW} × ${H} px. ` +
                `Elige PNG, que no tiene ese límite, o reduce el tamaño de salida`
            );
        }

        // Se reutiliza el camino del worker para obtener los píxeles ya
        // procesados a resolución completa, y solo se usa el canvas para
        // recodificar a JPEG.
        const name = this.getFileName('jpg');
        const pngBlob = await this.renderBlob(mode);
        const bitmap = await createImageBitmap(pngBlob);

        const canvas = document.createElement('canvas');
        try {
            try {
                canvas.width = bitmap.width;
                canvas.height = bitmap.height;
                canvas.getContext('2d').drawImage(bitmap, 0, 0);
            } finally {
                bitmap.close();
            }
            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
            if (!blob) throw new Error("el navegador no pudo generar el JPEG");
            this.downloadBlob(blob, name);
        } finally {
            canvas.width = canvas.height = 0;
        }
    },

    async renderBlob(mode, mimeType = 'image/png') {
        const filter = UIController.getActiveFilter();
        const params = UIController.getRenderParams();
        if (!params.structural && !UIController.currentConstants) {
            throw new Error("el análisis todavía no ha terminado, espera un momento y vuelve a intentarlo");
        }
        return ProcessingController.exportFullResolution({
            mimeType,
            blob: UIController.sourceBlob,
            constants: UIController.currentConstants,
            kind: filter,
            amount: params.filterAmount,
            levels: params.levels,
            previewWidth: UIController.currentOriginalData.width,
            mode
        });
    },

    buildParameters(output = null, includeNotes = el('includeNotes').checked) {
        const config = UIController.getActiveConfig();
        const k = UIController.currentConstants;
        const params = UIController.getRenderParams();
        const method = params.structural ? 'luminance-' + config.filter :
            config.filter === 'crgb' ? 'fixed-matrix' : 'pca';
        const record = {
            schemaVersion: 1,
            algorithmVersion: ALGORITHM_VERSION,
            method,
            input: UIController.sourceInfo,
            workingSpace: 'RGB8',
            output
        };
        if (params.structural) {
            const ratio = UIController.sourceSize.width / UIController.currentOriginalData.width;
            const { a, b } = structuralScales(config.filter, ratio);
            record.amount = params.filterAmount;
            record.sampleStepsPx = config.filter === 'dog' ? [a, b] : [a];
        } else if (k && k.filter === config.filter) {
            record.constantsSource = UIController.restoredConstants ? 'imported' : 'computed';
        }

        const metadata = {
            software: "ArqueoStretch",
            version: APP_VERSION,
            reproducibility: record,
            processing: {
                algorithm: config.filter,
                intensityPercent: config.percent,
                targetStd: config.intensity,
                levels: { black: config.black, gamma: config.gamma, white: config.white }
            },
            date: new Date().toISOString()
        };

        if (k && k.filter === config.filter) {
            metadata.derivedConstants = {
                means: k.m,
                matrix: k.M,
                stretchLow: k.lo,
                stretchRange: k.range
            };
        }

        if (UIController.sourceSize) {
            metadata.image = {
                sourceWidth: UIController.sourceSize.width,
                sourceHeight: UIController.sourceSize.height,
                previewWidth: UIController.currentOriginalData ? UIController.currentOriginalData.width : null,
                previewHeight: UIController.currentOriginalData ? UIController.currentOriginalData.height : null,
                note: params.structural
                    ? "Los pasos del filtro se escalan según la anchura de la previsualización."
                    : "Las constantes calculadas o importadas se aplican a la resolución completa."
            };
        }

        const activeRoi = RoiSelector.getActiveRoi();
        if (activeRoi) metadata.processing.regionOfInterest = activeRoi;
        if (includeNotes && UIController.annotations?.items.length) metadata.annotations = UIController.annotations;

        if (el('geoAuthCheck').checked) {
            const coords = GPSManager.getRoundedCoords();
            metadata.geolocation = coords || { note: "Solicitadas por el usuario, pero no disponibles al exportar." };
        }

        return new Blob([JSON.stringify(metadata, null, 4)], { type: "application/json" });
    }
};
