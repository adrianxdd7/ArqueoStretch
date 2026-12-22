import { VALID_FILTERS } from './filters.js';
import { spaceParams } from '../worker/color-space.js';
import { readLayer } from './annotation-layer.js';

function vector(v) {
    return Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
}

// El JSON solo guarda los coeficientes. El modo se deriva del filtro,
// igual que al calcular las constantes en el worker.
function readConstants(filter, k) {
    if (!k || !vector(k.means) || !Array.isArray(k.matrix) ||
        k.matrix.length !== 3 || !k.matrix.every(vector) ||
        !Number.isFinite(k.stretchLow) || !Number.isFinite(k.stretchRange) ||
        k.stretchRange < 1e-5) {
        throw new Error("Las constantes del archivo no son válidas.");
    }
    return {
        filter, mode: spaceParams(filter).mode, m: k.means, M: k.matrix,
        lo: k.stretchLow, range: k.stretchRange
    };
}

export function scaleRegion(r, image, preview) {
    const w = image.previewWidth, h = image.previewHeight;
    if (![w, h].every(v => Number.isSafeInteger(v) && v > 0) ||
        ![r.x, r.y, r.w, r.h].every(Number.isFinite) ||
        r.x < 0 || r.y < 0 || r.w <= 0 || r.h <= 0 ||
        r.x + r.w > w || r.y + r.h > h) {
        throw new Error("La zona de cálculo del archivo no es válida.");
    }
    const sx = preview.width / w, sy = preview.height / h;
    const x = Math.min(preview.width - 1, Math.round(r.x * sx));
    const y = Math.min(preview.height - 1, Math.round(r.y * sy));
    return {
        x, y,
        w: Math.max(1, Math.round((r.x + r.w) * sx) - x),
        h: Math.max(1, Math.round((r.y + r.h) * sy) - y)
    };
}

// Validar antes de tocar la interfaz. Un preset antiguo sin metadatos
// conserva la selección actual. Un análisis completo sin ROI la borra.
export function readAnalysis(data, source, preview) {
    const cfg = data?.processing ?? data;
    const filter = cfg?.filter || cfg?.algorithm;
    if (!VALID_FILTERS.includes(filter)) throw new Error("Algoritmo desconocido.");
    const image = data.image;
    const analysis = !!(image || data.derivedConstants || cfg.regionOfInterest || data.annotations !== undefined);
    if (!analysis) return { cfg };
    if (!source || !preview) throw new Error("Abre primero la fotografía original.");
    if (!image || image.sourceWidth !== source.width || image.sourceHeight !== source.height) {
        throw new Error("Las dimensiones no coinciden. Abre la fotografía original o usa un código de configuración.");
    }
    // Versiones antiguas podían arrastrar constantes de color al pasar a un filtro estructural.
    const color = filter !== 'dog' && filter !== 'unsharp_mask';
    const constants = color && data.derivedConstants !== undefined
        ? readConstants(filter, data.derivedConstants) : null;
    const roi = cfg.regionOfInterest ? scaleRegion(cfg.regionOfInterest, image, preview) : null;
    const roiSource = roi ? {
        roi: {
            x: cfg.regionOfInterest.x,
            y: cfg.regionOfInterest.y,
            w: cfg.regionOfInterest.w,
            h: cfg.regionOfInterest.h
        },
        previewWidth: image.previewWidth,
        previewHeight: image.previewHeight
    } : null;
    return { cfg, constants, roi, roiSource, annotations: readLayer(data.annotations, source) };
}
