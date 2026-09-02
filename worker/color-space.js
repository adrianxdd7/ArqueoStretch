// =========================================================================
// ArqueoStretch - worker/color-space.js
// Espacios de color del estiramiento por descorrelación: modos (YUV, YXX
// ponderado, CIELAB) y las tablas de consulta que evitan recalcular raíces
// cúbicas y codificación sRGB para cada uno de los millones de píxeles de
// una exportación.
// =========================================================================

// Modos de espacio de color. Se resuelven una vez, fuera de los bucles.
export const MODE_RGB = 0;   // pca_rgb, crgb y cualquier filtro no reconocido
export const MODE_YUV = 1;   // yuv_stretch
export const MODE_YXX = 2;   // yds, ybr, ybk, yre
export const MODE_LXX = 3;   // lab, lds, lre

// -------------------------------------------------------------------------
// TABLAS DE CONSULTA
//
// Las funciones no lineales (raíz cúbica de CIELAB y codificación sRGB) se
// tabulan porque en una exportación de 100 Mpx se llamarían cientos de
// millones de veces. Con 16384 entradas e interpolación lineal el error
// queda muy por debajo de la mitad de un valor de 8 bits, así que no es
// perceptible ni medible en el archivo final.
// -------------------------------------------------------------------------
const rgb2xyzlut = new Float64Array(256);
for (let i = 0; i < 256; i++) {
    let v = i / 255.0;
    v = (v > 0.04045) ? Math.pow((v + 0.055) / 1.055, 2.4) : (v / 12.92);
    rgb2xyzlut[i] = v * 100.0;
}

const FLAB_N = 16384;
const FLAB_MAX = 1.30;
const flabLut = new Float64Array(FLAB_N + 1);
for (let i = 0; i <= FLAB_N; i++) {
    const t = (i / FLAB_N) * FLAB_MAX;
    flabLut[i] = (t > 0.008856) ? Math.cbrt(t) : (7.787 * t + 0.13793103448275862);
}

export function fLab(t) {
    if (t <= 0) return 0.13793103448275862;
    if (t >= FLAB_MAX) return Math.cbrt(t);
    const x = (t / FLAB_MAX) * FLAB_N;
    const i = x | 0;
    const f = x - i;
    return flabLut[i] + (flabLut[i + 1] - flabLut[i]) * f;
}

export function fLabInv(t) {
    const t3 = t * t * t;
    return (t3 > 0.008856) ? t3 : ((t - 0.13793103448275862) / 7.787);
}

const SRGB_N = 16384;
const srgbLut = new Float64Array(SRGB_N + 1);
for (let i = 0; i <= SRGB_N; i++) {
    const v = i / SRGB_N;
    srgbLut[i] = (v > 0.0031308) ? (1.055 * Math.pow(v, 0.4166666666666667) - 0.055) : (12.92 * v);
}

export function xyz2rgbVal(val) {
    const v = val / 100.0;
    if (v <= 0) return 0;
    if (v >= 1) return 255;
    const x = v * SRGB_N;
    const i = x | 0;
    const f = x - i;
    const enc = srgbLut[i] + (srgbLut[i + 1] - srgbLut[i]) * f;
    // El redondeo y el acotado a [0,255] aquí dentro son deliberados: así
    // se comporta desde la primera versión, y los códigos de configuración
    // y los .json ya exportados tienen que seguir dando el mismo resultado.
    const out = Math.round(enc * 255.0);
    return out < 0 ? 0 : (out > 255 ? 255 : out);
}

// -------------------------------------------------------------------------
// PARÁMETROS DEL ESPACIO DE COLOR
// -------------------------------------------------------------------------
export function spaceParams(filter) {
    const p = {
        mode: MODE_RGB,
        ky: 1.0, ku: 0.5, kv: 1.0,
        Lm1: 0.5, Lm2: 0.5, Am: 1.0, Bm: 1.0
    };

    if (filter === 'yuv_stretch') {
        p.mode = MODE_YUV;
    } else if (filter === 'yds' || filter === 'ybr' || filter === 'ybk' || filter === 'yre') {
        p.mode = MODE_YXX;
        if (filter === 'ybr') { p.ky = 1.0; p.ku = 0.8; p.kv = 0.4; }
        else if (filter === 'ybk') { p.ky = 1.5; p.ku = 0.2; p.kv = 1.6; }
        else if (filter === 'yre') { p.ky = 8.0; p.ku = 1.0; p.kv = 0.4; }
    } else if (filter === 'lab' || filter === 'lds' || filter === 'lre') {
        p.mode = MODE_LXX;
        if (filter === 'lds') { p.Am = 0.9; p.Bm = 0.5; }
        else if (filter === 'lre') { p.Am = 0.5; p.Bm = 1.0; }
    }
    return p;
}

export function forwardPixel(p, r, g, b, out) {
    switch (p.mode) {
        case MODE_YUV:
            out[0] = 0.299 * r + 0.587 * g + 0.114 * b;
            out[1] = -0.168736 * r - 0.331264 * g + 0.5 * b + 128;
            out[2] = 0.5 * r - 0.418688 * g - 0.081312 * b + 128;
            return;
        case MODE_YXX: {
            const y = 0.299 * r + 0.587 * g + 0.114 * b;
            out[0] = y;
            out[1] = p.ky * (b - p.ku * y);
            out[2] = p.ky * (r - p.kv * y);
            return;
        }
        case MODE_LXX: {
            const rX = rgb2xyzlut[r], gX = rgb2xyzlut[g], bX = rgb2xyzlut[b];
            const X = rX * 0.4124 + gX * 0.3576 + bX * 0.1805;
            const Y = rX * 0.2126 + gX * 0.7152 + bX * 0.0722;
            const Z = rX * 0.0193 + gX * 0.1192 + bX * 0.9505;
            const fX = fLab(X / 95.047);
            const fY = fLab(Y / 100.000);
            const fZ = fLab(Z / 108.883);
            out[0] = 116.0 * fY - 16.0;
            out[1] = (250.0 / p.Lm1) * (fX - p.Am * fY);
            out[2] = (100.0 / p.Lm2) * (p.Bm * fY - fZ);
            return;
        }
        default:
            out[0] = r; out[1] = g; out[2] = b;
    }
}

export function inversePixel(p, w1, w2, w3, out) {
    switch (p.mode) {
        case MODE_YUV: {
            const cb = w2 - 128, cr = w3 - 128;
            out[0] = w1 + 1.402 * cr;
            out[1] = w1 - 0.344136 * cb - 0.714136 * cr;
            out[2] = w1 + 1.772 * cb;
            return;
        }
        case MODE_YXX: {
            const r = (w3 / p.ky) + p.kv * w1;
            const b = (w2 / p.ky) + p.ku * w1;
            out[0] = r;
            out[1] = 1.70358 * (w1 - 0.299 * r - 0.114 * b);
            out[2] = b;
            return;
        }
        case MODE_LXX: {
            const fY = (w1 + 16.0) / 116.0;
            const fX = (p.Lm1 * w2 / 250.0) + p.Am * fY;
            const fZ = p.Bm * fY - (p.Lm2 * w3 / 100.0);
            const X = 95.047 * fLabInv(fX);
            const Y = 100.000 * fLabInv(fY);
            const Z = 108.883 * fLabInv(fZ);
            out[0] = xyz2rgbVal((X * 0.032406 + Y * -0.015372 + Z * -0.004986) * 100.0);
            out[1] = xyz2rgbVal((X * -0.009689 + Y * 0.018758 + Z * 0.000415) * 100.0);
            out[2] = xyz2rgbVal((X * 0.000557 + Y * -0.002040 + Z * 0.010570) * 100.0);
            return;
        }
        default:
            out[0] = w1; out[1] = w2; out[2] = w3;
    }
}
