// =========================================================================
// ArqueoStretch - js/processing-controller.js
// Coordinación con el worker
// =========================================================================
import { UIController } from './ui-controller.js';
import { WebGL2Pipeline } from './webgl-pipeline.js';
import { HistogramController } from './histogram-controller.js';
import { ShapeExtractor } from './shape-extractor.js';
import { Toast } from './toast.js';

export const ProcessingController = {
    worker: null,
    imageVersion: 0,
    busy: false,
    pending: null,
    exportJobs: new Map(),
    nextJobId: 1,

    init() {
        if (location.protocol === 'file:') {
            UIController.showFatalError(
                "ArqueoStretch tiene que abrirse desde un servidor web, no haciendo doble clic en el archivo.",
                "Los navegadores no permiten que una página abierta con file:// use procesos en segundo plano ni la cámara. " +
                "Súbela a GitHub Pages, o ábrela en local con un servidor sencillo (por ejemplo, ejecutando «python3 -m http.server» en la carpeta del proyecto y entrando en http://localhost:8000)."
            );
            return false;
        }

        try {
            if (this.worker) this.worker.terminate();
            this.worker = new Worker('worker.js', { type: 'module' });
        } catch (err) {
            UIController.showFatalError(
                "No se pudo iniciar el procesador de imagen.",
                "Comprueba que el archivo worker.js está en la misma carpeta que index.html y que la página se sirve por http:// o https://."
            );
            return false;
        }

        this.worker.onmessage = (e) => this.handleResponse(e);
        this.worker.onerror = () => {
            this.busy = false;
            this.pending = null;
            this.exportJobs.forEach(job => job.reject(new Error("el procesador de imagen falló")));
            this.exportJobs.clear();
            UIController.updateStatus("El procesador de imagen ha fallado. Recarga la página si vuelve a ocurrir.", "error");
        };
        return true;
    },

    dispatch(originalData, filterValue, targetStd, roi, constants = null) {
        if (!originalData || !this.worker) return;

        UIController.currentConstants = null;
        // Los filtros de GPU no pasan por el worker.
        if (filterValue === 'dog' || filterValue === 'unsharp_mask') {
            this.pending = null;
            UIController.currentProcessedData = originalData;
            WebGL2Pipeline.invalidateTexture();
            UIController.requestWebGLRender();
            if (UIController.isLabMode) HistogramController.draw(UIController.currentProcessedData);
            UIController.updateStatus("Listo", "ok");
            return;
        }

        // Coalescencia: si ya hay un cálculo en marcha, se guarda solo la
        // petición más reciente en vez de encolarlas todas. Mover el slider
        // generaba decenas de recálculos completos por segundo.
        if (this.busy) {
            this.pending = { originalData, filterValue, targetStd, roi, constants };
            return;
        }

        this.busy = true;
        UIController.updateStatus("Calculando", "busy");

        const bufferCopy = new Uint8ClampedArray(originalData.data.length);
        bufferCopy.set(originalData.data);

        this.worker.postMessage({
            imgData: { width: originalData.width, height: originalData.height, data: bufferCopy },
            filter: filterValue,
            targetStd, constants,
            version: this.imageVersion,
            roi: roi || null
        }, [bufferCopy.buffer]);
    },

    /**
     * Lanza la exportación a resolución completa. El worker decodifica el
     * archivo original, lo recorre por bandas y devuelve un PNG ya montado.
     * La interfaz sigue respondiendo durante todo el proceso.
     */
    exportFullResolution(job) {
        return new Promise((resolve, reject) => {
            if (!this.worker) { reject(new Error("el procesador de imagen no está disponible")); return; }
            const jobId = this.nextJobId++;
            this.exportJobs.set(jobId, { resolve, reject });
            this.worker.postMessage({ type: 'export', jobId, ...job });
        });
    },

    handleExportMessage(data) {
        const job = this.exportJobs.get(data.jobId);

        if (data.type === 'export-progress') {
            let msg = "Preparando la exportación";
            if (data.stage === 'analizando') msg = `Analizando la máscara, ${Math.round(data.progress * 100)} %`;
            else if (data.stage === 'procesando') msg = `Exportando, ${Math.round(data.progress * 100)} %`;
            else if (data.stage === 'comprimiendo') msg = "Comprimiendo el archivo";

            UIController.updateStatus(msg, "busy");
            // Sin duración: en modo campo el panel de datos está oculto y
            // este aviso es lo único que informa de que algo está pasando.
            Toast.show(msg, "info", 0);
            return;
        }

        if (!job) return;
        this.exportJobs.delete(data.jobId);
        Toast.hide();
        if (data.error) job.reject(new Error(data.error));
        else job.resolve(data.blob);
    },

    handleResponse(e) {
        if (e.data && (e.data.type === 'export' || e.data.type === 'export-progress')) {
            this.handleExportMessage(e.data);
            return;
        }

        if (e.data && e.data.type === 'shape') {
            ShapeExtractor.handleWorkerMessage(e.data);
            return;
        }

        if (e.data && e.data.type === 'shape_clean') {
            ShapeExtractor.handleCleanupMessage(e.data);
            return;
        }

        this.busy = false;

        const runPending = () => {
            if (!this.pending) return;
            const job = this.pending;
            this.pending = null;
            this.dispatch(job.originalData, job.filterValue, job.targetStd, job.roi, job.constants);
        };

        // Un resultado atrasado no debe sobrescribir un JSON recién abierto
        // ni el cambio a un filtro estructural mientras el worker estaba ocupado.
        const active = UIController.getActiveFilter();
        if (this.pending || UIController.intensityTimer || active === 'dog' ||
            active === 'unsharp_mask' || e.data.version !== this.imageVersion) { runPending(); return; }

        if (e.data.error) {
            UIController.updateStatus("No se pudo procesar la imagen: " + e.data.error, "error");
            runPending();
            return;
        }

        if (!UIController.currentOriginalData) { runPending(); return; }

        const w = UIController.currentOriginalData.width;
        const h = UIController.currentOriginalData.height;

        UIController.currentProcessedData = new ImageData(e.data.dstUint8, w, h);
        // Las constantes derivadas (medias, matriz y límites del estiramiento)
        // se guardan para reutilizarlas tal cual en la exportación a
        // resolución completa: así el archivo es exactamente lo que se ve.
        UIController.currentConstants = e.data.constants || null;
        WebGL2Pipeline.invalidateTexture();
        UIController.updateStatus("Listo", "ok");

        if (!UIController.isHoldingOriginal) {
            UIController.requestWebGLRender();
            if (UIController.isLabMode) HistogramController.draw(UIController.currentProcessedData);
        }

        runPending();
    }
};
