// =========================================================================
// ArqueoStretch - js/resizer-controller.js
// Tiradores de redimensionar
// - #resizer  (vertical, solo escritorio >=1100px): reparto de ancho.
// - #resizerV (horizontal, por debajo de 1100px): altura de la preview.
// Ambos con ratón, dedo y teclado (role="separator" + aria-valuenow).
// =========================================================================
import { el } from './dom.js';

export const ResizerController = {
    init() {
        this.initHorizontalSplitter();
        this.initVerticalSplitter();
    },

    initHorizontalSplitter() {
        const resizer = el('resizer');
        const container = el('mainContainer');
        if (!resizer || !container) return;

        let isDragging = false;
        let currentPercentage = 55;

        const setPercentage = (percentage) => {
            currentPercentage = Math.max(25, Math.min(75, percentage));
            document.documentElement.style.setProperty('--left-width', `${currentPercentage}%`);
            resizer.setAttribute('aria-valuenow', Math.round(currentPercentage));
        };

        const startDrag = () => {
            isDragging = true;
            resizer.classList.add('dragging');
            document.body.style.cursor = 'col-resize';
        };

        const doDrag = (e) => {
            if (!isDragging) return;
            const containerRect = container.getBoundingClientRect();
            const clientX = e.clientX != null ? e.clientX : (e.touches && e.touches[0] && e.touches[0].clientX);
            if (clientX == null) return;
            const newLeftWidth = clientX - containerRect.left;
            setPercentage((newLeftWidth / containerRect.width) * 100);
        };

        const stopDrag = () => {
            if (!isDragging) return;
            isDragging = false;
            resizer.classList.remove('dragging');
            document.body.style.cursor = '';
        };

        resizer.addEventListener('keydown', (e) => {
            const step = 3;
            if (e.key === 'ArrowLeft') { e.preventDefault(); setPercentage(currentPercentage - step); }
            if (e.key === 'ArrowRight') { e.preventDefault(); setPercentage(currentPercentage + step); }
        });

        resizer.addEventListener('mousedown', startDrag);
        window.addEventListener('mousemove', doDrag);
        window.addEventListener('mouseup', stopDrag);
        resizer.addEventListener('touchstart', startDrag, { passive: true });
        window.addEventListener('touchmove', doDrag, { passive: true });
        window.addEventListener('touchend', stopDrag);

        setPercentage(55);
    },

    initVerticalSplitter() {
        const resizerV = el('resizerV');
        const viewerCard = el('viewerCard');
        if (!resizerV || !viewerCard) return;

        let isDragging = false;
        let startY = 0;
        let startHeight = 0;

        const applyHeight = (newHeight) => {
            const maxHeight = window.innerHeight * 0.75;
            const clamped = Math.max(120, Math.min(maxHeight, newHeight));
            viewerCard.style.height = `${clamped}px`;
            viewerCard.style.maxHeight = 'none';
            viewerCard.style.aspectRatio = 'auto';
            resizerV.setAttribute('aria-valuenow', Math.round(clamped));
        };

        const startDrag = (e) => {
            isDragging = true;
            resizerV.classList.add('dragging');
            const clientY = e.clientY != null ? e.clientY : (e.touches && e.touches[0] && e.touches[0].clientY);
            startY = clientY || 0;
            startHeight = viewerCard.getBoundingClientRect().height;
        };

        const doDrag = (e) => {
            if (!isDragging) return;
            const clientY = e.clientY != null ? e.clientY : (e.touches && e.touches[0] && e.touches[0].clientY);
            if (clientY == null) return;
            applyHeight(startHeight + (clientY - startY));
        };

        const stopDrag = () => {
            if (!isDragging) return;
            isDragging = false;
            resizerV.classList.remove('dragging');
        };

        resizerV.addEventListener('keydown', (e) => {
            const step = 30;
            const current = viewerCard.getBoundingClientRect().height;
            if (e.key === 'ArrowUp') { e.preventDefault(); applyHeight(current - step); }
            if (e.key === 'ArrowDown') { e.preventDefault(); applyHeight(current + step); }
        });

        resizerV.addEventListener('mousedown', startDrag);
        window.addEventListener('mousemove', doDrag);
        window.addEventListener('mouseup', stopDrag);
        resizerV.addEventListener('touchstart', startDrag, { passive: true });
        window.addEventListener('touchmove', doDrag, { passive: true });
        window.addEventListener('touchend', stopDrag);
    }
};
