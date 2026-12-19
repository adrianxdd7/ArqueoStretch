// =========================================================================
// ArqueoStretch - js/roi-selector.js
// Selección de zona (ROI)
// =========================================================================
import { el } from './dom.js';
import { UIController } from './ui-controller.js';
import { ZoomController } from './zoom-controller.js';
import { Toast } from './toast.js';
import { TrainingMarker } from './training-marker.js';
import { scaleRegion } from './analysis-parameters.js';

export const RoiSelector = {
    drawMode: false, dragging: false, startContainerPoint: null, roi: null,

    init() {
        this.card = el('viewerCard');
        this.overlay = el('roiOverlay');
        this.modeBtn = el('roiSelectModeBtn');
        this.clearBtn = el('roiClearBtn');
        this.useCheck = el('useRoiCheck');

        this.modeBtn.addEventListener('click', () => this.toggleDrawMode());
        this.clearBtn.addEventListener('click', () => this.clear());
        this.useCheck.addEventListener('change', () => UIController.dispatchProcessing());

        this.card.addEventListener('mousedown', (e) => this.onDown(e));
        this.card.addEventListener('mousemove', (e) => this.onMove(e));
        window.addEventListener('mouseup', (e) => this.onUp(e));
        this.card.addEventListener('touchstart', (e) => this.onDown(e), { passive: false });
        this.card.addEventListener('touchmove', (e) => this.onMove(e), { passive: false });
        this.card.addEventListener('touchend', (e) => this.onUp(e), { passive: false });
    },

    toggleDrawMode() {
        if (!UIController.currentOriginalData) {
            UIController.updateStatus("Carga primero una imagen para poder dibujar la selección.", "warn");
            return;
        }
        ZoomController.reset();
        this.drawMode = !this.drawMode;
        this.dragging = false;
        this.overlay.classList.add('hidden');
        this.redrawOverlay();
        window.dispatchEvent(new Event('as:roi'));
        if (this.drawMode && TrainingMarker.mode) TrainingMarker.setMode(null);
        this.modeBtn.setAttribute('aria-pressed', String(this.drawMode));
        this.modeBtn.classList.toggle('btn--primary', this.drawMode);
        if (this.drawMode) {
            UIController.updateStatus("Arrastra sobre la imagen para dibujar el recuadro.", "ok", { toast: true });
        }
    },

    // silent = true al cargar una imagen nueva, para no lanzar un
    // reprocesado innecesario antes de tiempo.
    clear(silent) {
        this.roi = null;
        this.dragging = false;
        this.drawMode = false;
        this.overlay.classList.add('hidden');
        this.useCheck.checked = false;
        this.useCheck.disabled = true;
        this.modeBtn.setAttribute('aria-pressed', 'false');
        this.modeBtn.classList.remove('btn--primary');
        if (!silent) {
            UIController.restoredRoi = null;
            UIController.dispatchProcessing();
        }
    },

    getActiveRoi() {
        return (this.useCheck && this.useCheck.checked && this.roi) ? this.roi : null;
    },

    /**
     * Recupera una selección tras cambiar la resolución de trabajo. Las
     * coordenadas están en píxeles de la previsualización, así que hay que
     * escalarlas en ambos ejes; si no, el recuadro apuntaría a otra parte
     * de la foto.
     */
    restoreScaled(roi, fromWidth, fromHeight, activa, imgW, imgH) {
        if (!roi || !fromWidth || !fromHeight || !imgW || !imgH) return;
        const x = Math.max(0, Math.min(fromWidth - 1, roi.x));
        const y = Math.max(0, Math.min(fromHeight - 1, roi.y));
        const clamped = {
            x, y,
            w: Math.max(1, Math.min(roi.w, fromWidth - x)),
            h: Math.max(1, Math.min(roi.h, fromHeight - y))
        };
        const scaled = scaleRegion(
            clamped,
            { previewWidth: fromWidth, previewHeight: fromHeight },
            { width: imgW, height: imgH }
        );
        this.restore(scaled, activa, imgW, imgH);
    },

    restore(roi, activa, imgW, imgH) {
        this.clear(true);
        if (!roi) return;
        this.roi = roi;
        this.useCheck.disabled = false;
        this.useCheck.checked = !!activa;
        this.redrawOverlay(imgW, imgH);
    },

    // El marco vive dentro del visor transformado y acompaña al zoom.
    // No se dibuja en el lienzo ni se incluye en el archivo exportado.
    redrawOverlay() {
        if (this.dragging) return;
        const roi = this.getActiveRoi();
        const canvas = el('canvasView');
        const rect = this.card.getBoundingClientRect();
        const show = roi && !this.drawMode && rect.width && rect.height &&
            !['dog', 'unsharp_mask'].includes(UIController.getActiveFilter());
        this.overlay.classList.toggle('hidden', !show);
        if (!show) return;
        const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height);
        Object.assign(this.overlay.style, {
            left: (rect.width - canvas.width * scale) / 2 + roi.x * scale + 'px',
            top: (rect.height - canvas.height * scale) / 2 + roi.y * scale + 'px',
            width: roi.w * scale + 'px', height: roi.h * scale + 'px'
        });
        this.overlay.classList.add('retained');
    },

    getImageElement() {
        const canvas = el('canvasView');
        return canvas.classList.contains('hidden') ? el('videoPreview') : canvas;
    },

    containerPoint(evt) {
        const rect = this.card.getBoundingClientRect();
        const point = (evt.touches && evt.touches[0]) || (evt.changedTouches && evt.changedTouches[0]) || evt;
        return { x: point.clientX - rect.left, y: point.clientY - rect.top, rect };
    },

    toImageCoords(containerX, containerY, rect) {
        const element = this.getImageElement();
        const imgW = element.videoWidth || element.width;
        const imgH = element.videoHeight || element.height;
        if (!imgW || !imgH) return null;

        const boxW = rect.width, boxH = rect.height;
        const imgRatio = imgW / imgH, boxRatio = boxW / boxH;
        let renderW, renderH, offsetX, offsetY;
        if (imgRatio > boxRatio) {
            renderW = boxW; renderH = boxW / imgRatio; offsetX = 0; offsetY = (boxH - renderH) / 2;
        } else {
            renderH = boxH; renderW = boxH * imgRatio; offsetY = 0; offsetX = (boxW - renderW) / 2;
        }
        const x = (containerX - offsetX) / renderW * imgW;
        const y = (containerY - offsetY) / renderH * imgH;
        return { x: Math.max(0, Math.min(imgW, x)), y: Math.max(0, Math.min(imgH, y)) };
    },

    onDown(evt) {
        if (!this.drawMode || !UIController.currentOriginalData) return;
        evt.preventDefault();
        this.dragging = true;
        this.startContainerPoint = this.containerPoint(evt);
        this.overlay.classList.remove('hidden', 'retained');
        this.overlay.style.left = this.startContainerPoint.x + 'px';
        this.overlay.style.top = this.startContainerPoint.y + 'px';
        this.overlay.style.width = '0px';
        this.overlay.style.height = '0px';
    },

    onMove(evt) {
        if (!this.dragging) return;
        evt.preventDefault();
        const p = this.containerPoint(evt);
        this.overlay.style.left = Math.min(this.startContainerPoint.x, p.x) + 'px';
        this.overlay.style.top = Math.min(this.startContainerPoint.y, p.y) + 'px';
        this.overlay.style.width = Math.abs(p.x - this.startContainerPoint.x) + 'px';
        this.overlay.style.height = Math.abs(p.y - this.startContainerPoint.y) + 'px';
    },

    onUp(evt) {
        if (!this.dragging) return;
        this.dragging = false;
        this.overlay.classList.add('hidden');
        const p = this.containerPoint(evt);
        const rect = p.rect;

        const c0 = this.toImageCoords(Math.min(this.startContainerPoint.x, p.x), Math.min(this.startContainerPoint.y, p.y), rect);
        const c1 = this.toImageCoords(Math.max(this.startContainerPoint.x, p.x), Math.max(this.startContainerPoint.y, p.y), rect);
        if (!c0 || !c1) { this.overlay.classList.add('hidden'); return; }

        const roiW = c1.x - c0.x, roiH = c1.y - c0.y;
        if (roiW < 15 || roiH < 15) {
            this.overlay.classList.add('hidden');
            UIController.updateStatus("La selección es demasiado pequeña. Dibuja un recuadro más grande.", "warn");
            return;
        }

        const rx = Math.round(c0.x), ry = Math.round(c0.y);
        this.roi = {
            x: rx,
            y: ry,
            w: Math.max(1, Math.round(c1.x) - rx),
            h: Math.max(1, Math.round(c1.y) - ry)
        };
        UIController.restoredRoi = null;
        this.useCheck.disabled = false;
        this.useCheck.checked = true;
        Toast.hide();
        this.drawMode = false;
        this.redrawOverlay();
        this.modeBtn.setAttribute('aria-pressed', 'false');
        this.modeBtn.classList.remove('btn--primary');
        UIController.dispatchProcessing();
    }
};
