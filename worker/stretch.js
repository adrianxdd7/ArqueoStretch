// =========================================================================
// ArqueoStretch - worker/stretch.js
// El estiramiento por descorrelación en sí: muestreo de la imagen, cálculo
// de las constantes (medias + matriz 3x3, vía PCA sobre la covarianza o la
// matriz fija de CRGB), límites robustos por percentiles, la curva de
// niveles y la aplicación final píxel a píxel.
// =========================================================================

import { spaceParams, forwardPixel, inversePixel } from './color-space.js';
import { jacobiEigenDecomposition } from './linalg.js';

// Nº de píxeles de muestra para estimar medias, covarianza y percentiles.
// Por debajo de esta cifra se usan todos.
const STAT_SAMPLE_TARGET = 2000000;

// Vectores reutilizables: evitan reservar memoria dentro de los bucles.
const _fwd = new Float64Array(3);
const _inv = new Float64Array(3);

// -------------------------------------------------------------------------
// MUESTREO
//
// Rejilla 2D en lugar de un salto lineal: un salto lineal que coincidiera
// con el ancho de la imagen muestrearía siempre la misma columna.
// -------------------------------------------------------------------------
export function sampleGrid(w, h, roi, target) {
    let x0 = 0, y0 = 0, x1 = w, y1 = h;
    if (roi) {
        x0 = Math.max(0, Math.floor(roi.x));
        y0 = Math.max(0, Math.floor(roi.y));
        x1 = Math.min(w, Math.ceil(roi.x + roi.w));
        y1 = Math.min(h, Math.ceil(roi.y + roi.h));
        if (x1 <= x0 || y1 <= y0) { x0 = 0; y0 = 0; x1 = w; y1 = h; }
    }
    const area = (x1 - x0) * (y1 - y0);
    const step = Math.max(1, Math.ceil(Math.sqrt(area / (target || STAT_SAMPLE_TARGET))));
    return { x0, y0, x1, y1, step, restrictedToRoi: !!roi };
}

/**
 * Recorre los píxeles de muestra. Dentro de una selección se descartan los
 * quemados y los completamente negros: en abrigos con sol duro esas zonas
 * distorsionan la matriz de covarianza y estropean el realce del resto.
 */
export function forEachSample(data, w, grid, fn) {
    let count = 0;
    for (let y = grid.y0; y < grid.y1; y += grid.step) {
        const row = y * w;
        for (let x = grid.x0; x < grid.x1; x += grid.step) {
            const idx = (row + x) * 4;
            const r = data[idx], g = data[idx + 1], b = data[idx + 2];
            if (grid.restrictedToRoi) {
                if ((r > 250 && g > 250 && b > 250) || (r < 5 && g < 5 && b < 5)) continue;
            }
            fn(r, g, b);
            count++;
        }
    }
    return count;
}

// -------------------------------------------------------------------------
// CÁLCULO DE LAS CONSTANTES
//
// Devuelve todo lo que hace falta para transformar cualquier píxel de la
// imagen a cualquier resolución: el vector de medias, la matriz 3x3 ya
// compuesta, y los límites del estiramiento final de contraste.
// -------------------------------------------------------------------------
export function computeConstants(data, w, h, filter, targetStd, roi) {
    if (!isFinite(targetStd) || targetStd <= 0) {
        throw new Error("El valor de intensidad recibido no es válido.");
    }

    const p = spaceParams(filter);
    let grid = sampleGrid(w, h, roi);

    // --- Medias ---
    let s1 = 0, s2 = 0, s3 = 0;
    let n = forEachSample(data, w, grid, (r, g, b) => {
        forwardPixel(p, r, g, b, _fwd);
        s1 += _fwd[0]; s2 += _fwd[1]; s3 += _fwd[2];
    });

    // Si el descarte de píxeles quemados deja la selección casi vacía, se
    // repite sin filtrar: mejor un cálculo imperfecto que ninguno.
    if (n < 64 && grid.restrictedToRoi) {
        grid = { ...grid, restrictedToRoi: false };
        s1 = s2 = s3 = 0;
        n = forEachSample(data, w, grid, (r, g, b) => {
            forwardPixel(p, r, g, b, _fwd);
            s1 += _fwd[0]; s2 += _fwd[1]; s3 += _fwd[2];
        });
    }

    if (n === 0) throw new Error("No hay píxeles utilizables para calcular el color.");

    const m1 = s1 / n, m2 = s2 / n, m3 = s3 / n;

    // --- Matriz 3x3 ---
    let M;

    if (filter === 'crgb') {
        // Matriz fija de DStretch, sin PCA.
        const k = targetStd / 10.0;
        M = [
            [0.37 * k, 0.34 * k, 0.30 * k],
            [-3.80 * k, 7.70 * k, -4.00 * k],
            [-1.80 * k, 0.22 * k, 2.00 * k]
        ];
    } else {
        let c00 = 0, c01 = 0, c02 = 0, c11 = 0, c12 = 0, c22 = 0;
        forEachSample(data, w, grid, (r, g, b) => {
            forwardPixel(p, r, g, b, _fwd);
            const v1 = _fwd[0] - m1, v2 = _fwd[1] - m2, v3 = _fwd[2] - m3;
            c00 += v1 * v1; c01 += v1 * v2; c02 += v1 * v3;
            c11 += v2 * v2; c12 += v2 * v3; c22 += v3 * v3;
        });

        const div = Math.max(1, n - 1);
        const cov = [
            [c00 / div, c01 / div, c02 / div],
            [c01 / div, c11 / div, c12 / div],
            [c02 / div, c12 / div, c22 / div]
        ];

        const eigen = jacobiEigenDecomposition(cov);
        const order = [0, 1, 2].sort((a, b) => eigen.values[b] - eigen.values[a]);

        const L = order.map(i => eigen.values[i]);
        const V = [
            [eigen.vectors[0][order[0]], eigen.vectors[0][order[1]], eigen.vectors[0][order[2]]],
            [eigen.vectors[1][order[0]], eigen.vectors[1][order[1]], eigen.vectors[1][order[2]]],
            [eigen.vectors[2][order[0]], eigen.vectors[2][order[1]], eigen.vectors[2][order[2]]]
        ];

        // LRE es muy sensible: DStretch reduce su escala a la mitad.
        const effective = (filter === 'lre') ? targetStd * 0.5 : targetStd;
        const eps = 1e-6;
        const sc = [1.0, 1.0, 1.0];
        for (let i = 0; i < 3; i++) {
            if (!isFinite(L[i])) throw new Error("El cálculo estadístico no convergió con esta imagen.");
            if (L[i] > 1e-4) sc[i] = effective / Math.sqrt(L[i] + eps);
        }

        // M = V · diag(escalas) · Vt, que es rotar al espacio principal,
        // estirar y volver, todo condensado en una sola matriz.
        M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
                M[i][j] = V[i][0] * sc[0] * V[j][0]
                        + V[i][1] * sc[1] * V[j][1]
                        + V[i][2] * sc[2] * V[j][2];
            }
        }
    }

    const constants = { filter, mode: p.mode, m: [m1, m2, m3], M, lo: 0, range: 255 };

    // --- Límites del estiramiento final, por percentiles ---
    const bounds = computeStretchBounds(data, w, grid, p, constants);
    constants.lo = bounds.lo;
    constants.range = bounds.range;

    return constants;
}

/**
 * ESTIRAMIENTO ROBUSTO POR PERCENTILES
 *
 * Estirar contra el mínimo y el máximo absolutos es muy vulnerable a dos o
 * tres píxeles atípicos (ruido del sensor, un reflejo, polvo en el
 * objetivo): esos pocos píxeles bastan para aplastar el resto de la imagen
 * en una banda estrecha de grises. Los espacios de ganancia alta (YRE, con
 * ky = 8.0) amplifican también esos atípicos.
 *
 * Se recorta un porcentaje pequeño de las muestras más extremas por cada
 * lado antes de estirar, que es lo que hacen DStretch e ImageJ en su
 * autocontraste.
 */
export function computeStretchBounds(data, w, grid, p, k) {
    const m = k.m, M = k.M;

    const transform = (r, g, b, out) => {
        forwardPixel(p, r, g, b, _fwd);
        const v1 = _fwd[0] - m[0], v2 = _fwd[1] - m[1], v3 = _fwd[2] - m[2];
        inversePixel(p,
            M[0][0] * v1 + M[0][1] * v2 + M[0][2] * v3 + m[0],
            M[1][0] * v1 + M[1][1] * v2 + M[1][2] * v3 + m[1],
            M[2][0] * v1 + M[2][1] * v2 + M[2][2] * v3 + m[2],
            out);
        if (!isFinite(out[0])) out[0] = 128;
        if (!isFinite(out[1])) out[1] = 128;
        if (!isFinite(out[2])) out[2] = 128;
    };

    let lo = Infinity, hi = -Infinity;
    forEachSample(data, w, grid, (r, g, b) => {
        transform(r, g, b, _inv);
        for (let c = 0; c < 3; c++) {
            if (_inv[c] < lo) lo = _inv[c];
            if (_inv[c] > hi) hi = _inv[c];
        }
    });

    if (!isFinite(lo) || !isFinite(hi) || hi - lo < 1e-5) {
        return { lo: isFinite(lo) ? lo : 0, range: 1e-5 };
    }

    const NBINS = 2048;
    const bins = new Uint32Array(NBINS);
    const binScale = (NBINS - 1) / (hi - lo);
    let samples = 0;

    forEachSample(data, w, grid, (r, g, b) => {
        transform(r, g, b, _inv);
        for (let c = 0; c < 3; c++) {
            bins[Math.min(NBINS - 1, Math.max(0, Math.round((_inv[c] - lo) * binScale)))]++;
        }
        samples += 3;
    });

    const CLIP_FRACTION = 0.005;
    const clip = Math.floor(samples * CLIP_FRACTION);

    let cum = 0, loBin = 0;
    for (let b = 0; b < NBINS; b++) { cum += bins[b]; if (cum > clip) { loBin = b; break; } }
    cum = 0; let hiBin = NBINS - 1;
    for (let b = NBINS - 1; b >= 0; b--) { cum += bins[b]; if (cum > clip) { hiBin = b; break; } }

    let loValue = lo + loBin / binScale;
    let hiValue = lo + hiBin / binScale;
    if (hiValue <= loValue) { loValue = lo; hiValue = hi; }

    return { lo: loValue, range: Math.max(1e-5, hiValue - loValue) };
}

// -------------------------------------------------------------------------
// APLICACIÓN A PÍXELES
//
// srcData es RGBA. dst puede ser RGBA (previsualización) o RGB (PNG).
// Sin arrays intermedios: se lee un píxel, se transforma y se escribe.
// -------------------------------------------------------------------------
export function applyConstants(srcData, dst, count, k, dstChannels, levelsLut) {
    const p = spaceParams(k.filter);
    const m = k.m, M = k.M;
    const inv = 255.0 / k.range;
    const lo = k.lo;

    for (let i = 0; i < count; i++) {
        const s = i * 4;
        forwardPixel(p, srcData[s], srcData[s + 1], srcData[s + 2], _fwd);
        const v1 = _fwd[0] - m[0], v2 = _fwd[1] - m[1], v3 = _fwd[2] - m[2];

        inversePixel(p,
            M[0][0] * v1 + M[0][1] * v2 + M[0][2] * v3 + m[0],
            M[1][0] * v1 + M[1][1] * v2 + M[1][2] * v3 + m[1],
            M[2][0] * v1 + M[2][1] * v2 + M[2][2] * v3 + m[2],
            _inv);

        const d = i * dstChannels;
        for (let c = 0; c < 3; c++) {
            let val = _inv[c];
            if (!isFinite(val)) val = 128;
            let out = Math.round((val - lo) * inv);
            out = out < 0 ? 0 : (out > 255 ? 255 : out);
            dst[d + c] = levelsLut ? levelsLut[out] : out;
        }
        if (dstChannels === 4) dst[d + 3] = 255;
    }
}

/**
 * Curva de niveles (punto negro, gamma, punto blanco) como tabla de 256
 * entradas. Es exactamente lo que hace el shader de la previsualización,
 * así que la exportación coincide con lo que se ve en pantalla.
 */
export function buildLevelsLut(levels) {
    if (!levels) return null;
    const black = levels.black, white = levels.white, gamma = levels.gamma;
    if (black === 0 && white === 255 && Math.abs(gamma - 1) < 1e-9) return null;

    const lut = new Uint8ClampedArray(256);
    const range = Math.max(white - black, 1e-5) / 255.0;
    const b = black / 255.0;
    const invGamma = 1.0 / gamma;

    for (let i = 0; i < 256; i++) {
        let t = ((i / 255.0) - b) / range;
        t = t < 0 ? 0 : (t > 1 ? 1 : t);
        lut[i] = Math.round(Math.pow(t, invGamma) * 255.0);
    }
    return lut;
}
