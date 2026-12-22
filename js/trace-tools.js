import { el } from './dom.js';
import { photoBox, sourcePoint } from './annotation-layer.js';
import { paintRange } from './sliders.js';

const svgNS = 'http://www.w3.org/2000/svg';
const colors = { pintura:'#ff8274', soporte:'#6aeba0', add:'#ffb643', erase:'#25262b' };
const modes = { clip:'clipTrace', add:'addTrace', erase:'eraseTrace' };

// El SVG sigue a viewportInner. La entrada usa su caja transformada, la
// representación usa la caja local para no aplicar dos veces el zoom.
function pointAt(event, clamp) {
    const canvas = el('canvasView');
    const box = photoBox(canvas.getBoundingClientRect(), canvas);
    const e = event.touches?.[0] || event.changedTouches?.[0] || event;
    return sourcePoint(e.clientX, e.clientY, box, { width:1, height:1 }, clamp);
}

function strokePath(stroke, layer, live = false) {
    const canvas = el('canvasView');
    const box = photoBox({ left:0, top:0, width:layer.clientWidth, height:layer.clientHeight }, canvas);
    const svg = document.createElementNS(svgNS, 'svg');
    Object.assign(svg.style, { left:box.left+'px', top:box.top+'px', width:box.width+'px', height:box.height+'px' });
    svg.setAttribute('viewBox', '0 0 ' + canvas.width + ' ' + canvas.height);
    if (!live) svg.classList.add('sample');
    const path = document.createElementNS(svgNS, 'polyline');
    path.setAttribute('stroke', colors[stroke.mode]);
    path.setAttribute('stroke-width', stroke.diameter * canvas.width);
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('fill', 'none');
    path.setAttribute('opacity', live ? '.95' : '.68');
    svg.append(path);
    layer.append(svg);
    const append = p => {
        const pt = svg.createSVGPoint();
        pt.x = p.x * canvas.width;
        pt.y = p.y * canvas.height;
        path.points.appendItem(pt);
    };
    append(stroke.points[0]); // Un segmento de longitud cero permite marcar con un toque.
    stroke.points.forEach(append);
    return { svg, append };
}

export const TraceTools = {
    brush:false,
    edits:[],
    get reviewing() { return !!modes[this.marker?.mode]; },
    get visible() { return this.edits.length && el('showReview').checked; },
    init(marker, shape) {
        this.marker = marker;
        this.shape = shape;
        const choose = brush => {
            marker.setMode(null);
            this.brush = brush;
            el('sampleRect').setAttribute('aria-pressed', String(!brush));
            el('sampleBrush').setAttribute('aria-pressed', String(brush));
            el('brushPanel').classList.toggle('hidden', !brush);
        };
        el('sampleRect').onclick = () => choose(false);
        el('sampleBrush').onclick = () => choose(true);
        for (const id of ['brushSize','editSize','traceOpacity']) {
            paintRange(id);
            el(id).addEventListener('input', () => {
                paintRange(id);
                el(id+'Value').value = el(id).value + (id === 'traceOpacity' ? ' %' : ' px');
            });
        }
        el('traceOpacity').oninput = e => {
            el('shapeOverlayCanvas').style.opacity = e.target.value / 100;
        };
        el('showSamples').onchange = e => marker.overlayContainer.classList.toggle('samples-hidden', !e.target.checked);
        for (const [mode,id] of Object.entries(modes)) {
            el(id).onclick = () => {
                marker.toggleMode(mode);
                if (this.reviewing) {
                    el('shapeOverlayToggle').checked = true;
                    el('showReview').checked = true;
                    this.refresh();
                }
            };
        }
        el('undoTrace').onclick = () => {
            this.edits.pop();
            this.refresh();
        };
        el('showReview').onchange = () => {
            if (this.reviewing) marker.setMode(null);
            if (el('showReview').checked) el('shapeOverlayToggle').checked = true;
            this.refresh();
        };
        el('saveReview').onclick = () => {
            if (this.edits.length) shape.exportSilhouette(this.edits);
        };
    },
    syncMode(mode) {
        for (const [key,id] of Object.entries(modes)) {
            el(id).setAttribute('aria-pressed', String(mode === key));
        }
    },
    refresh() {
        const empty = !this.edits.length;
        el('undoTrace').disabled = el('saveReview').disabled = empty;
        if (empty && !this.reviewing) el('showReview').checked = false;
        this.marker.redraw();
        this.shape.setOverlayVisible(el('shapeOverlayToggle').checked);
    },
    reset() {
        this.edits = [];
        el('showReview').checked = false;
        el('undoTrace').disabled = el('saveReview').disabled = true;
        el('showSamples').checked = true;
        this.marker.overlayContainer.classList.remove('samples-hidden');
    },
    drawLimit(stroke) {
        const layer = this.marker.overlayContainer, canvas = el('canvasView');
        const box = photoBox({ left:0, top:0, width:layer.clientWidth, height:layer.clientHeight }, canvas);
        const [a,b] = stroke.points;
        const rect = document.createElement('div');
        rect.className = 'clip-box';
        Object.assign(rect.style, {
            left:box.left + Math.min(a.x,b.x)*box.width + 'px',
            top:box.top + Math.min(a.y,b.y)*box.height + 'px',
            width:Math.abs(a.x-b.x)*box.width + 'px',
            height:Math.abs(a.y-b.y)*box.height + 'px'
        });
        layer.append(rect);
        return rect;
    },
    redrawLimit() {
        if (!this.visible || !this.shape.probability || !el('shapeOverlayToggle').checked) return;
        const clip = this.edits.findLast(edit => edit.mode === 'clip');
        if (clip) this.drawLimit(clip);
    },
    start(e) {
        const p = pointAt(e, false);
        if (!p) return;
        if (this.marker.mode === 'clip') {
            this.stroke = { mode:'clip', points:[p,p] };
            return;
        }
        const diameter = Number(el(this.reviewing ? 'editSize' : 'brushSize').value) / el('canvasView').width;
        this.stroke = { mode:this.marker.mode, diameter, points:[p] };
        this.live = strokePath(this.stroke, this.marker.overlayContainer, true);
    },
    move(e) {
        if (!this.stroke) return;
        const p = pointAt(e, true);
        if (!p) return;
        if (this.stroke.mode === 'clip') {
            this.stroke.points[1] = p;
            this.limit?.remove();
            this.limit = this.drawLimit(this.stroke);
            return;
        }
        const prev = this.stroke.points.at(-1);
        if (p.x === prev.x && p.y === prev.y) return;
        this.stroke.points.push(p);
        this.live.append(p);
    },
    cancel() {
        this.live?.svg.remove();
        this.limit?.remove();
        this.limit = null;
        this.live = this.stroke = null;
    },
    end(e) {
        if (!this.stroke) return;
        this.move(e);
        const stroke = this.stroke;
        this.cancel();
        if (!this.reviewing) return this.marker.addSample(stroke);
        if (stroke.mode === 'clip') {
            const [a,b] = stroke.points;
            if (Math.abs(a.x-b.x)*this.shape.width < 1 || Math.abs(a.y-b.y)*this.shape.height < 1) return;
            this.marker.setMode(null);
        }
        this.edits.push(stroke);
        this.refresh();
    },
    draw(stroke) { strokePath(stroke, this.marker.overlayContainer); }
};
