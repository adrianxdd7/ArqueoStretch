import { el } from './dom.js';

// Elige el reparto que muestra más detalle de cada foto sin recortarla.
export function gridColumns(count, width, height, imageWidth, imageHeight) {
    let best = 2, bestScale = 0;
    for (const cols of [2, 1, 4]) {
        if (cols > count) continue;
        const rows = count / cols;
        const w = (width - 4 * (cols - 1)) / cols;
        const h = (height - 4 * (rows - 1)) / rows;
        if (w < 148 || h < 120) continue;
        const scale = Math.min(w / imageWidth, h / imageHeight);
        if (scale > bestScale) { best = cols; bestScale = scale; }
    }
    return best;
}

export function arrangeComparison() {
    if (document.body.dataset.view !== 'compare') return;
    const grid = el('comparison'), image = el('canvasView');
    const cols = gridColumns(Number(grid.dataset.count), grid.clientWidth, grid.clientHeight, image.width, image.height);
    grid.style.gridTemplateColumns = 'repeat(' + cols + ',minmax(0,1fr))';
}
