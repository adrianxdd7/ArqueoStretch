import { ZoomController as zoom } from './zoom-controller.js';
import { el } from './dom.js';

// Fracción visible de cada eje, descontando el espacio negro del encuadre.
function axis(span, length, offset) {
    const start = (span - length) / 2 * zoom.scale + offset;
    const total = length * zoom.scale;
    const low = Math.max(0, -start / total);
    return { low, high: Math.min(1, (span - start) / total), span, total };
}

export function initMinimap() {
    const map = el('minimap'), frame = el('mapFrame'), thumb = el('mapPhoto');
    const card = el('viewerCard'), photo = el('originalPhoto');
    let ready = false, drag;

    function bounds() {
        const { width, height } = card.getBoundingClientRect();
        const ratio = Math.min(width / photo.width, height / photo.height);
        return [
            axis(width, photo.width * ratio, zoom.translateX),
            axis(height, photo.height * ratio, zoom.translateY)
        ];
    }

    function update() {
        map.hidden = !ready || !card.clientWidth || !card.clientHeight ||
            document.body.dataset.view === 'compare' || zoom.scale <= 1;
        if (map.hidden) return;
        const [x, y] = bounds();
        map.hidden = x.high - x.low >= .9999 && y.high - y.low >= .9999;
        frame.style.inset = [y.low, 1 - x.high, 1 - y.high, x.low].map(v => 100*v + '%').join(' ');
    }

    window.addEventListener('as:photo', () => {
        ready = true;
        const ratio = Math.min(1, 320 / Math.max(photo.width, photo.height));
        thumb.width = Math.max(1, Math.round(photo.width * ratio));
        thumb.height = Math.max(1, Math.round(photo.height * ratio));
        const ctx = thumb.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(photo, 0, 0, thumb.width, thumb.height);
        update();
    });
    window.addEventListener('as:zoom', update);

    function move(e) {
        const box = thumb.getBoundingClientRect();
        const [x, y] = bounds();
        const shift = (a, fraction) => (1 - zoom.scale) * a.span / 2 + (.5 - fraction) * a.total;
        zoom.translateX = shift(x, (e.clientX - box.left) / box.width - drag.x);
        zoom.translateY = shift(y, (e.clientY - box.top) / box.height - drag.y);
        zoom.clampTranslate();
        zoom.applyTransform();
    }
    map.onpointerdown = e => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.preventDefault();
        map.setPointerCapture(e.pointerId);
        const box = thumb.getBoundingClientRect();
        const [x, y] = bounds();
        const grab = e.target === frame;
        drag = {
            id: e.pointerId,
            x: grab ? (e.clientX - box.left) / box.width - (x.low + x.high) / 2 : 0,
            y: grab ? (e.clientY - box.top) / box.height - (y.low + y.high) / 2 : 0
        };
        move(e);
    };
    map.onpointermove = e => { if (drag?.id === e.pointerId) move(e); };
    map.onlostpointercapture = () => { drag = null; };
    map.onkeydown = e => {
        const keys = { ArrowLeft: [1,0], ArrowRight: [-1,0], ArrowUp: [0,1], ArrowDown: [0,-1] };
        if (!Object.hasOwn(keys, e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        const [dx, dy] = keys[e.key];
        zoom.translateX += card.clientWidth * dx * .25;
        zoom.translateY += card.clientHeight * dy * .25;
        zoom.clampTranslate();
        zoom.applyTransform();
    };
    map.onclick = e => { if (e.detail === 0 && !e.pointerType) {
        zoom.translateX = (1 - zoom.scale) * card.clientWidth / 2;
        zoom.translateY = (1 - zoom.scale) * card.clientHeight / 2;
        zoom.applyTransform();
    } };
}
