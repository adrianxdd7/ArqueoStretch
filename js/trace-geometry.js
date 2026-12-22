// Coordenadas relativas a la foto, independientes del zoom y de la vista.
// Cada fila contiene intervalos de píxeles [inicio, fin). Se prueba el centro
// de cada píxel contra los discos y el cuerpo de los segmentos del pincel.
export function brushRows(stroke, width, height) {
    const rows = new Map();
    const radius = stroke.diameter * width / 2;
    function span(y, a, b) {
        const x0 = Math.max(0, Math.ceil(a - .5));
        const x1 = Math.min(width, Math.floor(b - .5) + 1);
        if (x1 <= x0) return;
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y).push([x0, x1]);
    }
    let prev;
    for (const point of stroke.points) {
        const x = point.x * width, y = point.y * height;
        const a = prev || { x, y };
        const dx = x - a.x, dy = y - a.y;
        const len = Math.hypot(dx, dy);
        const start = Math.max(0, Math.ceil(Math.min(y, a.y) - radius - .5));
        const end = Math.min(height - 1, Math.floor(Math.max(y, a.y) + radius - .5));
        for (let row = start; row <= end; row++) {
            const v = row + .5;
            if (Math.abs(v - y) <= radius) {
                const half = Math.sqrt(Math.max(0, radius*radius - (v-y)**2));
                span(row, x - half, x + half);
            }
            if (!len) continue;
            // Proyección sobre el segmento y distancia perpendicular.
            if (!dy) {
                if (Math.abs(v-y) <= radius) span(row, Math.min(x,a.x), Math.max(x,a.x));
            } else if (!dx) {
                if (v >= Math.min(y,a.y) && v <= Math.max(y,a.y)) span(row, x-radius, x+radius);
            } else {
                const mid = a.x + dx*(v-a.y)/dy, half = radius*len/Math.abs(dy);
                const left = a.x - dy*(v-a.y)/dx, right = left + len*len/dx;
                span(row, Math.max(mid-half, Math.min(left,right)), Math.min(mid+half, Math.max(left,right)));
            }
        }
        prev = { x, y };
    }
    // Un trazo que vuelve sobre sí mismo no aumenta el peso de sus píxeles.
    for (const intervals of rows.values()) {
        intervals.sort((a,b) => a[0]-b[0]);
        let last = 0;
        for (let i=1; i<intervals.length; i++) {
            const [a,b] = intervals[i];
            if (a <= intervals[last][1]) intervals[last][1] = Math.max(intervals[last][1], b);
            else intervals[++last] = intervals[i];
        }
        intervals.length = last + 1;
    }
    return rows;
}

export function sampleRects(regions, width, height) {
    const out = [];
    for (const region of regions) {
        if (!region.points) { out.push(region); continue; }
        for (const [y, spans] of brushRows(region, width, height)) {
            for (const [x, end] of spans) out.push({ x, y, w:end-x, h:1 });
        }
    }
    return out;
}

// La revisión opera sobre el alfa de la silueta después del umbral y la
// limpieza. Nunca modifica las probabilidades, las muestras ni el RGB.
export function reviewRows(edits, width, height) {
    let clip = null;
    const changes = new Map();
    for (const edit of edits) {
        if (edit.mode === 'clip') {
            const [a,b] = edit.points;
            const edge = (v, size) => Math.ceil(v * size - .5);
            clip = [edge(Math.min(a.x,b.x),width), edge(Math.min(a.y,b.y),height),
                edge(Math.max(a.x,b.x),width), edge(Math.max(a.y,b.y),height)];
            continue;
        }
        for (const [y, spans] of brushRows(edit, width, height)) {
            if (!changes.has(y)) changes.set(y, []);
            changes.get(y).push({ add:edit.mode === 'add', spans });
        }
    }
    return (rgba, y, preview = false) => {
        const row = changes.get(y);
        if (row) for (const { add, spans } of row) {
            for (const [start,end] of spans) for (let x=start; x<end; x++) {
                const i = x*4;
                if (preview && add) {
                    rgba[i] = 255; rgba[i+1] = 182; rgba[i+2] = 67;
                }
                rgba[i+3] = add ? (preview ? 215 : 255) : 0;
            }
        }
        if (!clip) return;
        const [left,top,right,bottom] = clip;
        if (y < top || y >= bottom) {
            for (let i=3; i<rgba.length; i+=4) rgba[i]=0;
        } else {
            for (let x=0; x<left; x++) rgba[4*x+3]=0;
            for (let x=right; x<width; x++) rgba[4*x+3]=0;
        }
    };
}
