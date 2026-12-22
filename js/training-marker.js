// =========================================================================
// ArqueoStretch - js/training-marker.js
//
// Zonas de entrenamiento (pintura / soporte)
//
// Rectángulos en píxeles de la vista y trazos relativos a la foto.
// Solo se notifica una edición
// al confirmar una marca válida o borrar las muestras, nunca al redibujar.
// =========================================================================
import { el } from './dom.js';
import { UIController } from './ui-controller.js';
import { RoiSelector } from './roi-selector.js';
import { ZoomController } from './zoom-controller.js';
import { TraceTools } from './trace-tools.js';

export const TrainingMarker = {
    mode: null,           // null | 'pintura' | 'soporte' | 'clip' | 'add' | 'erase'
    dragging: false,
    startContainerPoint: null,
    dragBox: null,
    regions: { pintura: [], soporte: [] },
    order: [],

    init(shape) {
        this.onChange = () => shape.samplesChanged();
        this.card = el('viewerCard');
        this.overlayContainer = el('trainingOverlay');
        TraceTools.init(this, shape);
        el('undoSample').onclick = () => {
            const cls = this.order.pop();
            if (!cls) return;
            this.regions[cls].pop();
            this.onChange();
            this.redraw();
            this.updateCounts();
        };

        el('markPaintBtn').addEventListener('click', () => this.toggleMode('pintura'));
        el('markSupportBtn').addEventListener('click', () => this.toggleMode('soporte'));
        el('clearTrainingBtn').addEventListener('click', () => this.clearAll());

        this.card.addEventListener('mousedown', (e) => this.onDown(e));
        window.addEventListener('mousemove', (e) => this.onMove(e));
        window.addEventListener('mouseup', (e) => this.onUp(e));
        this.card.addEventListener('touchstart', (e) => this.onDown(e), { passive: false });
        this.card.addEventListener('touchmove', (e) => this.onMove(e), { passive: false });
        this.card.addEventListener('touchend', (e) => this.onUp(e), { passive: false });
        this.card.addEventListener('touchcancel', () => this.cancel());
        window.addEventListener('blur', () => this.cancel());

        this.updateCounts();
    },

    reset() {
        TraceTools.reset();
        el('multiSupport').checked = false;
        this.order = [];
        this.regions = { pintura: [], soporte: [] };
        this.setMode(null);
        this.redraw();
        this.updateCounts();
    },

    toggleMode(cls) {
        if (!UIController.currentOriginalData) {
            UIController.updateStatus("Carga primero una imagen.", "warn");
            return;
        }
        this.setMode(this.mode === cls ? null : cls);
    },

    // Incompatible con dibujar la zona de cálculo: los dos leen el mismo
    // gesto de arrastrar sobre el visor, así que solo uno puede estar
    // activo a la vez.
    setMode(cls) {
        this.cancel();
        this.mode = cls;
        TraceTools.syncMode(cls);
        if (cls) {
            if (RoiSelector.drawMode) RoiSelector.toggleDrawMode();
            if (!TraceTools.brush && !TraceTools.reviewing) ZoomController.reset();
        }
        el('markPaintBtn').setAttribute('aria-pressed', String(cls === 'pintura'));
        el('markPaintBtn').classList.toggle('btn--primary', cls === 'pintura');
        el('markSupportBtn').setAttribute('aria-pressed', String(cls === 'soporte'));
        el('markSupportBtn').classList.toggle('btn--primary', cls === 'soporte');
        this.card.classList.toggle('marking-training', !!cls);
        if (cls && !TraceTools.reviewing) UIController.updateStatus(`Arrastra sobre la imagen para marcar una zona de ${cls}.`, "ok", { toast: true });
    },

    cancel() {
        TraceTools.cancel();
        this.dragging = false;
        this.dragBox?.remove();
        this.dragBox = null;
    },

    onDown(evt) {
        if (!this.mode || !UIController.currentOriginalData || evt.button > 0 ||
            evt.target.closest('button,select,input')) return;
        if (evt.touches?.length > 1) return this.cancel();
        evt.preventDefault();
        if (TraceTools.brush || TraceTools.reviewing) return TraceTools.start(evt);
        this.dragging = true;
        this.startContainerPoint = RoiSelector.containerPoint(evt);
        this.dragBox = document.createElement('div');
        this.dragBox.className = 'training-box training-box--' + this.mode;
        this.dragBox.style.left = this.startContainerPoint.x + 'px';
        this.dragBox.style.top = this.startContainerPoint.y + 'px';
        this.dragBox.style.width = '0px';
        this.dragBox.style.height = '0px';
        this.overlayContainer.appendChild(this.dragBox);
    },

    onMove(evt) {
        if (TraceTools.stroke) {
            evt.preventDefault();
            return TraceTools.move(evt);
        }
        if (!this.dragging) return;
        evt.preventDefault();
        const p = RoiSelector.containerPoint(evt);
        this.dragBox.style.left = Math.min(this.startContainerPoint.x, p.x) + 'px';
        this.dragBox.style.top = Math.min(this.startContainerPoint.y, p.y) + 'px';
        this.dragBox.style.width = Math.abs(p.x - this.startContainerPoint.x) + 'px';
        this.dragBox.style.height = Math.abs(p.y - this.startContainerPoint.y) + 'px';
    },

    onUp(evt) {
        if (TraceTools.stroke) return TraceTools.end(evt);
        if (!this.dragging) return;
        this.dragging = false;
        const p = RoiSelector.containerPoint(evt);
        const rect = p.rect;

        const c0 = RoiSelector.toImageCoords(Math.min(this.startContainerPoint.x, p.x), Math.min(this.startContainerPoint.y, p.y), rect);
        const c1 = RoiSelector.toImageCoords(Math.max(this.startContainerPoint.x, p.x), Math.max(this.startContainerPoint.y, p.y), rect);

        if (this.dragBox) { this.dragBox.remove(); this.dragBox = null; }
        if (!c0 || !c1) return;

        const regW = c1.x - c0.x, regH = c1.y - c0.y;
        if (regW < 8 || regH < 8) {
            UIController.updateStatus("La zona es demasiado pequeña. Arrastra un poco más.", "warn");
            return;
        }

        this.addSample({ x: Math.round(c0.x), y: Math.round(c0.y), w: Math.round(regW), h: Math.round(regH) });
    },

    addSample(region) {
        this.regions[this.mode].push(region);
        this.order.push(this.mode);
        this.onChange();
        this.redraw();
        this.updateCounts();
    },

    clearAll() {
        this.cancel();
        this.order = [];
        this.regions = { pintura: [], soporte: [] };
        this.onChange();
        this.redraw();
        this.updateCounts();
    },

    redraw() {
        this.overlayContainer.innerHTML = '';
        TraceTools.redrawLimit();
        const rect = this.card.getBoundingClientRect();
        for (const cls of ['pintura', 'soporte']) {
            for (const reg of this.regions[cls]) {
                if (reg.points) { TraceTools.draw(reg); continue; }
                const box = this.imageRectToScreenBox(reg, rect);
                if (!box) continue;
                const div = document.createElement('div');
                div.className = 'sample training-box training-box--' + cls;
                div.style.left = box.left + 'px';
                div.style.top = box.top + 'px';
                div.style.width = box.width + 'px';
                div.style.height = box.height + 'px';
                this.overlayContainer.appendChild(div);
            }
        }
    },

    // Camino inverso a RoiSelector.toImageCoords: de un rectángulo en
    // píxeles de imagen a su caja en pantalla, con el mismo encaje que usa
    // el resto del visor.
    imageRectToScreenBox(reg, rect) {
        const element = RoiSelector.getImageElement();
        const imgW = element.videoWidth || element.width;
        const imgH = element.videoHeight || element.height;
        if (!imgW || !imgH || !rect.width || !rect.height) return null;

        const imgRatio = imgW / imgH, boxRatio = rect.width / rect.height;
        let renderW, renderH, offsetX, offsetY;
        if (imgRatio > boxRatio) {
            renderW = rect.width; renderH = rect.width / imgRatio; offsetX = 0; offsetY = (rect.height - renderH) / 2;
        } else {
            renderH = rect.height; renderW = rect.height * imgRatio; offsetY = 0; offsetX = (rect.width - renderW) / 2;
        }
        return {
            left: offsetX + reg.x / imgW * renderW,
            top: offsetY + reg.y / imgH * renderH,
            width: reg.w / imgW * renderW,
            height: reg.h / imgH * renderH
        };
    },

    updateCounts() {
        el('undoSample').disabled = !this.order.length;
        const n = this.regions.pintura.length;
        const m = this.regions.soporte.length;
        el('paintRegionCount').textContent = n + (n === 1 ? ' zona' : ' zonas');
        el('supportRegionCount').textContent = m + (m === 1 ? ' zona' : ' zonas');
    }
};
