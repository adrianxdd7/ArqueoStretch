// Coordenadas continuas sobre los bordes de la fuente orientada. La capa
// nunca se remuestrea al cambiar el tamaño de la vista de trabajo.
export const MAX_MARKS = 500;
export const MAX_LABEL = 160;
const invalid = 'La capa de anotaciones no es válida.';

export function readLayer(raw, size) {
    if (raw === undefined) return null;
    const valid = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
        p.x >= 0 && p.x <= size.width && p.y >= 0 && p.y <= size.height;
    if (!raw || raw.version !== 1 || raw.width !== size.width || raw.height !== size.height ||
        !Array.isArray(raw.items) || raw.items.length > MAX_MARKS) throw new Error(invalid);
    const point = p => ({ x: p.x, y: p.y });
    const items = raw.items.map(item => {
        if (!item || !['point', 'zone', 'distance'].includes(item.type) ||
            !valid(item.a) || typeof item.label !== 'string' || item.label.length > MAX_LABEL ||
            /[\x00-\x1f\ufffe\uffff]/.test(item.label)) throw new Error(invalid);
        const mark = { type: item.type, a: point(item.a), label: item.label };
        if (item.type !== 'point') {
            if (!valid(item.b) || !distance(item) ||
                (item.type === 'zone' && (item.a.x === item.b.x || item.a.y === item.b.y))) {
                throw new Error(invalid);
            }
            mark.b = point(item.b);
        }
        return mark;
    });
    return { version: 1, width: size.width, height: size.height, items };
}

export function distance({ a, b }) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

export function measure(mark) {
    return Number(distance(mark).toFixed(2)) + ' px';
}

// El rectángulo de canvas ya incorpora zoom y desplazamiento. Reproducir
// object-fit:contain con la proporción real de la previa (puede redondearse).
export function photoBox(rect, preview) {
    const fit = Math.min(rect.width / preview.width, rect.height / preview.height);
    const width = preview.width * fit, height = preview.height * fit;
    return {
        left: rect.left + (rect.width - width) / 2,
        top: rect.top + (rect.height - height) / 2, width, height
    };
}

export function sourcePoint(x, y, box, size, clamp = false) {
    if (!box.width || !box.height) return null;
    const u = (x - box.left) / box.width, v = (y - box.top) / box.height;
    if (!clamp && (u < 0 || u > 1 || v < 0 || v > 1)) return null;
    return { x: Math.max(0, Math.min(1, u)) * size.width,
             y: Math.max(0, Math.min(1, v)) * size.height };
}

const NS = 'http://www.w3.org/2000/svg';
function append(parent, tag, attrs, text) {
    const node = document.createElementNS(NS, tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
}

// Conservar el texto íntegro en el título y el JSON. Abreviar solo la
// leyenda cuando no cabe en la parte de la fotografía que queda libre.
let metrics;
function caption(prefix, label, space) {
    if (!label) return prefix;
    if (!metrics) {
        metrics = document.createElement('canvas').getContext('2d');
        metrics.font = '600 14px sans-serif';
    }
    const text = prefix + ' · ' + label;
    if (metrics.measureText(text).width <= space) return text;
    const chars = Array.from(text);
    let low = prefix.length, high = chars.length;
    while (high - low > 1) {
        const mid = Math.floor((low + high) / 2);
        if (metrics.measureText(chars.slice(0, mid).join('') + '…').width <= space) low = mid;
        else high = mid;
    }
    return low > prefix.length + 3 ? chars.slice(0, low).join('') + '…' : prefix;
}

// Un mismo dibujo vectorial para la vista y para el SVG sin fotografía.
// Las etiquetas son texto, nunca marcado ni atributos procedentes del JSON.
export function drawLayer(svg, layer, unit, draft = null) {
    const { width, height, items } = layer;
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.replaceChildren();
    function draw(mark, index) {
        const { type, a, b, label } = mark;
        const group = append(svg, 'g', { fill: 'none', 'stroke-linecap': 'round' });
        if (label) append(group, 'title', {}, label);
        const swatch = mark === draft ? '#ffc863' : '#fff';
        for (const [stroke, weight] of [['#171719',4], [swatch,2]]) {
            const style = { stroke, 'stroke-width': weight * unit };
            if (type === 'zone') {
                append(group, 'rect', { ...style, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y),
                    width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) });
            } else if (type === 'point') {
                append(group, 'circle', { ...style, cx: a.x, cy: a.y, r: 5 * unit });
            } else {
                append(group, 'line', { ...style, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
                for (const p of [a, b]) append(group, 'circle', { ...style, cx: p.x, cy: p.y, r: 2 * unit });
            }
        }
        const origin = type === 'distance' ? { x: (a.x+b.x)/2, y: (a.y+b.y)/2 } : a;
        const prefix = String(index + 1) + (type === 'distance' ? ' · ' + measure(mark) : '');
        const right = origin.x > width / 2;
        const x = origin.x + (right ? -9 : 9) * unit;
        const y = Math.max(14 * unit, Math.min(height - 4 * unit, origin.y - 7 * unit));
        const title = caption(prefix, label, (right ? x : width - x) / unit - 4);
        append(group, 'text', { x, y, 'font-family': 'sans-serif', 'font-size': 14 * unit,
            'font-weight': 600, 'text-anchor': right ? 'end' : 'start', 'paint-order': 'stroke',
            stroke: '#171719', 'stroke-width': 3 * unit, fill: swatch }, title);
    }
    items.forEach(draw);
    if (draft) draw(draft, items.length);
}

export async function svgFile(layer, photo = null) {
    const { width, height } = layer;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    drawLayer(svg, layer, Math.min(width, height) / 640);
    const xml = new XMLSerializer().serializeToString(svg);
    const type = 'image/svg+xml';
    if (!photo) return new Blob([xml], { type });
    // Dividir en múltiplos de tres para que solo el último fragmento
    // necesite relleno Base64. No crear un canvas de resolución completa.
    const start = xml.indexOf('>') + 1;
    const parts = [xml.slice(0, start), '<image width="' + width + '" height="' + height + '" href="data:image/png;base64,'];
    const chunk = 3 * 262144;
    for (let i = 0; i < photo.size; i += chunk) {
        const data = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(photo.slice(i, i + chunk));
        });
        parts.push(new Blob([data.slice(data.indexOf(',') + 1)]));
    }
    parts.push('"/>', xml.slice(start));
    return new Blob(parts, { type });
}
