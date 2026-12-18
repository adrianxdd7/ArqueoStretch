// =========================================================================
// ArqueoStretch - js/zoom-controller.js
// Zoom y desplazamiento del visor
// =========================================================================
import { el } from './dom.js';
import { RoiSelector } from './roi-selector.js';
import { TrainingMarker } from './training-marker.js';

export const ZoomController = {
    scale: 1, translateX: 0, translateY: 0, minScale: 1, maxScale: 8, isPanning: false,
    panOrigin: { x: 0, y: 0 },
    initialPinchDist: 0, initialScale: 1, isPinching: false,

    init() {
        this.card = el('viewerCard');
        this.inner = el('viewportInner');
        this.lbl = el('zoomLevelLabel');

        el('zoomInBtn').addEventListener('click', () => this.zoomAtCenter(1.3));
        el('zoomOutBtn').addEventListener('click', () => this.zoomAtCenter(1 / 1.3));
        el('zoomResetBtn').addEventListener('click', () => this.reset());

        this.card.addEventListener('wheel', (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.15 : (1 / 1.15);
            this.zoomAtPoint(factor, e.clientX, e.clientY);
        }, { passive: false });

        this.card.addEventListener('mousedown', (e) => this.onStart(e.clientX, e.clientY));
        window.addEventListener('mousemove', (e) => this.onMove(e.clientX, e.clientY));
        window.addEventListener('mouseup', () => this.onEnd());

        this.card.addEventListener('touchstart', (e) => {
            if (e.touches.length === 2) {
                e.preventDefault();
                this.isPinching = true;
                this.isPanning = false;
                this.initialPinchDist = Math.hypot(
                    e.touches[0].clientX - e.touches[1].clientX,
                    e.touches[0].clientY - e.touches[1].clientY
                );
                this.initialScale = this.scale;
            } else if (e.touches.length === 1) {
                if (this.scale > 1 && !RoiSelector.drawMode) e.preventDefault();
                this.onStart(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: false });

        this.card.addEventListener('touchmove', (e) => {
            if (this.isPinching && e.touches.length === 2) {
                e.preventDefault();
                const currentDist = Math.hypot(
                    e.touches[0].clientX - e.touches[1].clientX,
                    e.touches[0].clientY - e.touches[1].clientY
                );
                if (this.initialPinchDist > 0) {
                    const factor = currentDist / this.initialPinchDist;
                    const centerX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
                    const centerY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
                    this.zoomAtPointWithBaseScale(this.initialScale * factor, centerX, centerY);
                }
            } else if (this.isPanning && e.touches.length === 1) {
                e.preventDefault();
                this.onMove(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: false });

        this.card.addEventListener('touchend', (e) => {
            if (e.touches.length < 2) this.isPinching = false;
            if (e.touches.length === 0) this.onEnd();
        });
    },

    onStart(clientX, clientY) {
        if (RoiSelector.drawMode || TrainingMarker.mode) return;
        if (this.scale <= 1) return;
        this.isPanning = true;
        // Nombres claros: antes esto era { x: <valor de Y>, xX: <valor de X> },
        // que es exactamente el tipo de detalle que hace difícil tocar el código.
        this.panOrigin = { x: clientX - this.translateX, y: clientY - this.translateY };
    },

    onMove(clientX, clientY) {
        if (!this.isPanning) return;
        this.translateX = clientX - this.panOrigin.x;
        this.translateY = clientY - this.panOrigin.y;
        this.clampTranslate();
        this.applyTransform();
    },

    onEnd() { this.isPanning = false; },

    zoomAtCenter(factor) {
        const rect = this.card.getBoundingClientRect();
        this.zoomAtPoint(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
    },

    zoomAtPoint(factor, clientX, clientY) {
        if (RoiSelector.drawMode) return;
        this.zoomAtPointWithBaseScale(this.scale * factor, clientX, clientY);
    },

    zoomAtPointWithBaseScale(targetScale, clientX, clientY) {
        const rect = this.card.getBoundingClientRect();
        // En mosaico se amplía el mismo punto relativo en todas las celdas.
        const cell = document.elementFromPoint(clientX, clientY)?.closest('.proof-cell');
        const box = cell ? cell.getBoundingClientRect() : rect;
        const mouseX = (clientX - box.left) * rect.width / box.width;
        const mouseY = (clientY - box.top) * rect.height / box.height;
        const oldScale = this.scale;
        const newScale = Math.max(this.minScale, Math.min(this.maxScale, targetScale));

        if (newScale === oldScale) return;
        this.translateX = mouseX - (mouseX - this.translateX) * (newScale / oldScale);
        this.translateY = mouseY - (mouseY - this.translateY) * (newScale / oldScale);
        this.scale = newScale;
        if (this.scale === 1) { this.translateX = 0; this.translateY = 0; }
        this.clampTranslate();
        this.applyTransform();
    },

    clampTranslate() {
        const rect = this.card.getBoundingClientRect();
        const minX = rect.width * (1 - this.scale);
        const minY = rect.height * (1 - this.scale);
        this.translateX = Math.min(0, Math.max(minX, this.translateX));
        this.translateY = Math.min(0, Math.max(minY, this.translateY));
    },

    reset() {
        this.scale = 1; this.translateX = 0; this.translateY = 0;
        this.applyTransform();
    },

    applyTransform() {
        this.inner.style.transform = `translate(${this.translateX}px, ${this.translateY}px) scale(${this.scale})`;
        window.dispatchEvent(new Event('as:zoom'));
        this.lbl.textContent = `${Math.round(this.scale * 100)}%`;
    }
};
