// =========================================================================
// ArqueoStretch - js/training-marker.js
//
// Zonas de entrenamiento (pintura / soporte)
//
// Fase 1 del clasificador supervisado: solo marca y guarda las zonas, en
// píxeles de imagen, con la misma mecánica de arrastrar que ya usa
// RoiSelector para la zona de cálculo. Todavía no alimenta ninguna
// clasificación — eso llega en la fase siguiente, cuando el worker
// sustituya el k-medias actual por un clasificador estadístico entrenado
// con estas zonas.
// =========================================================================
import { el } from './dom.js';
import { UIController } from './ui-controller.js';
import { RoiSelector } from './roi-selector.js';
import { ZoomController } from './zoom-controller.js';

export const TrainingMarker = {
    mode: null,           // null | 'pintura' | 'soporte'
    dragging: false,
    startContainerPoint: null,
    dragBox: null,
    regions: { pintura: [], soporte: [] },   // {x, y, w, h} en píxeles de imagen

    init() {
        this.card = el('viewerCard');
        this.overlayContainer = el('trainingOverlay');

        el('markPaintBtn').addEventListener('click', () => this.toggleMode('pintura'));
        el('markSupportBtn').addEventListener('click', () => this.toggleMode('soporte'));
        el('clearTrainingBtn').addEventListener('click', () => this.clearAll());

        this.card.addEventListener('mousedown', (e) => this.onDown(e));
        this.card.addEventListener('mousemove', (e) => this.onMove(e));
        window.addEventListener('mouseup', (e) => this.onUp(e));
        this.card.addEventListener('touchstart', (e) => this.onDown(e), { passive: false });
        this.card.addEventListener('touchmove', (e) => this.onMove(e), { passive: false });
        this.card.addEventListener('touchend', (e) => this.onUp(e), { passive: false });

        this.updateCounts();
    },

    reset() {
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
        this.mode = cls;
        if (cls) {
            if (RoiSelector.drawMode) RoiSelector.toggleDrawMode();
            ZoomController.reset();
        }
        el('markPaintBtn').setAttribute('aria-pressed', String(cls === 'pintura'));
        el('markPaintBtn').classList.toggle('btn--primary', cls === 'pintura');
        el('markSupportBtn').setAttribute('aria-pressed', String(cls === 'soporte'));
        el('markSupportBtn').classList.toggle('btn--primary', cls === 'soporte');
        this.card.classList.toggle('marking-training', !!cls);
        if (cls) UIController.updateStatus(`Arrastra sobre la imagen para marcar una zona de ${cls}.`, "ok", { toast: true });
    },

    onDown(evt) {
        if (!this.mode || !UIController.currentOriginalData) return;
        evt.preventDefault();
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
        if (!this.dragging) return;
        evt.preventDefault();
        const p = RoiSelector.containerPoint(evt);
        this.dragBox.style.left = Math.min(this.startContainerPoint.x, p.x) + 'px';
        this.dragBox.style.top = Math.min(this.startContainerPoint.y, p.y) + 'px';
        this.dragBox.style.width = Math.abs(p.x - this.startContainerPoint.x) + 'px';
        this.dragBox.style.height = Math.abs(p.y - this.startContainerPoint.y) + 'px';
    },

    onUp(evt) {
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

        this.regions[this.mode].push({ x: Math.round(c0.x), y: Math.round(c0.y), w: Math.round(regW), h: Math.round(regH) });
        this.redraw();
        this.updateCounts();
    },

    clearAll() {
        this.regions = { pintura: [], soporte: [] };
        this.redraw();
        this.updateCounts();
    },

    redraw() {
        this.overlayContainer.innerHTML = '';
        const rect = this.card.getBoundingClientRect();
        for (const cls of ['pintura', 'soporte']) {
            for (const reg of this.regions[cls]) {
                const box = this.imageRectToScreenBox(reg, rect);
                if (!box) continue;
                const div = document.createElement('div');
                div.className = 'training-box training-box--' + cls;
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
        const n = this.regions.pintura.length;
        const m = this.regions.soporte.length;
        el('paintRegionCount').textContent = n + (n === 1 ? ' zona' : ' zonas');
        el('supportRegionCount').textContent = m + (m === 1 ? ' zona' : ' zonas');
    }
};
