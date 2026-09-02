// =========================================================================
// ArqueoStretch - worker/structural-filters.js
//
// FILTROS ESTRUCTURALES (DoG y máscara de enfoque)
//
// Estos SÍ dependen de los píxeles vecinos, así que no son estrictamente
// independientes por píxel. Se resuelven igual por bandas, añadiendo un
// margen vertical del tamaño del radio del desenfoque y descartándolo
// después.
//
// El desenfoque se calcula de forma separable (una pasada horizontal y otra
// vertical) en vez de con las 25 muestras del núcleo 5x5. Es válido porque
// el núcleo es el producto de dos binomiales y porque el desenfoque
// horizontal conmuta con la interpolación vertical, al ser ambos lineales.
// En una imagen de 100 Mpx la diferencia es entre segundos y minutos.
// =========================================================================

const BINOMIAL = [0.0625, 0.25, 0.375, 0.25, 0.0625];

function lumaOf(r, g, b) {
    return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Desenfoque horizontal de una fila, muestreando a posiciones fraccionarias
 * con interpolación lineal y bordes fijados (equivalente a CLAMP_TO_EDGE).
 * Trabaja sobre luminancia, que es lo único que usan ambos filtros.
 */
function blurRowH(lumaRow, w, scale, out) {
    for (let x = 0; x < w; x++) {
        let acc = 0;
        for (let i = -2; i <= 2; i++) {
            let sx = x + i * scale;
            if (sx < 0) sx = 0; else if (sx > w - 1) sx = w - 1;
            const x0 = sx | 0;
            const x1 = x0 + 1 > w - 1 ? w - 1 : x0 + 1;
            const f = sx - x0;
            acc += BINOMIAL[i + 2] * (lumaRow[x0] + (lumaRow[x1] - lumaRow[x0]) * f);
        }
        out[x] = acc;
    }
}

/**
 * Aplica DoG o máscara de enfoque a una banda, con los radios ya escalados
 * a la resolución real. srcData cubre las filas con margen; se devuelven
 * solo las útiles.
 */
export function applyStructuralScaled(srcData, srcW, srcH, offsetY, outRows, dst, dstChannels,
                               kind, amount, levelsLut, scales) {
    const luma = new Float32Array(srcW * srcH);
    for (let i = 0, n = srcW * srcH; i < n; i++) {
        const s = i * 4;
        luma[i] = lumaOf(srcData[s], srcData[s + 1], srcData[s + 2]);
    }

    const cacheA = new Map(), cacheB = new Map();

    const getRow = (cache, scale, y) => {
        const yy = y < 0 ? 0 : (y > srcH - 1 ? srcH - 1 : y);
        let row = cache.get(yy);
        if (row) return row;
        row = new Float32Array(srcW);
        blurRowH(luma.subarray(yy * srcW, yy * srcW + srcW), srcW, scale, row);
        cache.set(yy, row);
        return row;
    };

    const vBlur = (cache, scale, x, y) => {
        let acc = 0;
        for (let j = -2; j <= 2; j++) {
            let sy = y + j * scale;
            if (sy < 0) sy = 0; else if (sy > srcH - 1) sy = srcH - 1;
            const y0 = sy | 0;
            const y1 = y0 + 1 > srcH - 1 ? srcH - 1 : y0 + 1;
            const f = sy - y0;
            const rA = getRow(cache, scale, y0), rB = getRow(cache, scale, y1);
            acc += BINOMIAL[j + 2] * (rA[x] + (rB[x] - rA[x]) * f);
        }
        return acc;
    };

    const keep = Math.ceil(2 * scales.b) + 3;

    for (let outY = 0; outY < outRows; outY++) {
        const y = offsetY + outY;

        for (const cache of [cacheA, cacheB]) {
            for (const key of cache.keys()) {
                if (key < y - keep || key > y + keep) cache.delete(key);
            }
        }

        for (let x = 0; x < srcW; x++) {
            const d = (outY * srcW + x) * dstChannels;
            const a = vBlur(cacheA, scales.a, x, y);

            if (kind === 'dog') {
                const b = vBlur(cacheB, scales.b, x, y);
                let v = ((a - b) / 255.0) * amount + 0.5;
                v = v < 0 ? 0 : (v > 1 ? 1 : v);
                const out = Math.round(v * 255);
                const fin = levelsLut ? levelsLut[out] : out;
                dst[d] = fin; dst[d + 1] = fin; dst[d + 2] = fin;
            } else {
                const s = (y * srcW + x) * 4;
                const l = luma[y * srcW + x];
                for (let c = 0; c < 3; c++) {
                    const base = srcData[s + c];
                    const blurredC = a + (base - l);
                    let v = base + (base - blurredC) * amount;
                    v = v < 0 ? 0 : (v > 255 ? 255 : v);
                    const out = Math.round(v);
                    dst[d + c] = levelsLut ? levelsLut[out] : out;
                }
            }
            if (dstChannels === 4) dst[d + 3] = 255;
        }
    }
}
