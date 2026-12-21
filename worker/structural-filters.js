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

// El tamaño de banda de 0.16.2 también determina el origen de la
// interpolación vertical. Compartirlo evita diferencias de redondeo a 1:1.
export function stripHeight(width) {
    return Math.max(1, Math.floor(4000000 / width));
}

export function structuralMargin(scale) {
    return Math.ceil(2 * 4.0 * scale) + 2;
}

export function applyStructuralPreview(src, w, h, dst, kind, intensity, lut, scale = 1) {
    applyStructuralScaled(src, w, h, 0, h, dst, 4, kind,
        structuralAmount(kind, intensity), lut, structuralScales(kind, scale),
        { rows: stripHeight(w), margin: structuralMargin(scale) });
}

export function structuralScales(kind, scale = 1) {
    return { a: (kind === 'dog' ? 1.2 : 1.8) * scale, b: 4 * scale };
}

export function structuralAmount(kind, intensity) {
    return intensity / (kind === 'dog' ? 5 : 45);
}

/**
 * Aplica DoG o máscara de enfoque a una banda, con los radios ya escalados
 * a la resolución real. srcData cubre las filas con margen; se devuelven
 * solo las útiles.
 */
export function applyStructuralScaled(srcData, srcW, srcH, offsetY, outRows, dst, dstChannels,
                               kind, amount, levelsLut, scales, bands = null) {
    // Solo se retienen filas del vecindario. El término central (j = 0)
    // guarda la fila antes de escribir en ella, incluso si srcData === dst
    // en la vista RGBA. Se conserva el redondeo Float32 de luminancia y
    // desenfoque horizontal, y la acumulación vertical en doble precisión.
    const luma = new Float32Array(srcW);
    const fine = new Float64Array(srcW);
    const coarse = kind === 'dog' ? new Float64Array(srcW) : null;
    const cacheA = new Map(), cacheB = new Map();
    const pool = [];

    function getRow(cache, scale, y) {
        let row = cache.get(y);
        if (!row) {
            row = pool.pop() || new Float32Array(srcW);
            for (let x = 0, s = y * srcW * 4; x < srcW; x++, s += 4) {
                luma[x] = lumaOf(srcData[s], srcData[s + 1], srcData[s + 2]);
            }
            blurRowH(luma, srcW, scale, row);
            cache.set(y, row);
        }
        return row;
    }

    function blurRowV(cache, scale, y, origin, out) {
        const first = Math.floor(y - 2 * scale);
        for (const [key, row] of cache) {
            if (key < first) {
                cache.delete(key);
                pool.push(row);
            }
        }
        out.fill(0);
        for (let j = -2; j <= 2; j++) {
            // Obtener la fracción ANTES de sumar el origen. En coordenadas
            // absolutas, y + 1.2 puede caer al otro lado de un semitono DoG.
            const sy = Math.max(0, Math.min(srcH - 1 - origin, (y - origin) + j * scale));
            const local = sy | 0;
            const f = sy - local;
            const y0 = origin + local;
            const rA = getRow(cache, scale, y0);
            const rB = f ? getRow(cache, scale, y0 + 1) : rA;
            const weight = BINOMIAL[j + 2];
            for (let x = 0; x < srcW; x++) {
                out[x] += weight * (rA[x] + (rB[x] - rA[x]) * f);
            }
        }
    }

    for (let outY = 0; outY < outRows; outY++) {
        const y = offsetY + outY;
        const origin = bands ? Math.max(0, y - y % bands.rows - bands.margin) : 0;
        blurRowV(cacheA, scales.a, y, origin, fine);
        if (coarse) blurRowV(cacheB, scales.b, y, origin, coarse);

        for (let x = 0; x < srcW; x++) {
            const d = (outY * srcW + x) * dstChannels;
            const a = fine[x];

            if (kind === 'dog') {
                const b = coarse[x];
                let v = ((a - b) / 255.0) * amount + 0.5;
                v = v < 0 ? 0 : (v > 1 ? 1 : v);
                const out = Math.round(v * 255);
                const fin = levelsLut ? levelsLut[out] : out;
                dst[d] = fin; dst[d + 1] = fin; dst[d + 2] = fin;
            } else {
                const s = (y * srcW + x) * 4;
                const l = Math.fround(lumaOf(srcData[s], srcData[s + 1], srcData[s + 2]));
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
