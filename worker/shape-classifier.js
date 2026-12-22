// =========================================================================
// ArqueoStretch - worker/shape-classifier.js
//
// EXTRACCIÓN DE FORMA (pigmento vs. soporte)
//
// Clasificador supervisado de máxima verosimilitud, según Montero Ruiz et
// al. (1998, Trabajos de Prehistoria 55(1)) y Rogerio-Candelera & Élez
// Villar (calco del cáprido de la Sala de la Hoya, Altamira): el usuario
// marca zonas de entrenamiento de pintura y de soporte, cada clase se
// modela como una gaussiana en RGB, y cada píxel se clasifica según a cuál
// de las dos se parece más — no según un cluster genérico que haya que
// adivinar cuál es cuál.
//
// El resultado sigue sin ser una decisión binaria por píxel: se expresa
// como probabilidad continua de pertenencia, siguiendo el argumento de
// Cerrillo Cuenca (2024, "Las técnicas de realce digital en pinturas
// prehistóricas. Elementos para un debate", CPAG 34) de que ninguna técnica
// elimina el ruido del todo y una frontera nítida esconde esa
// incertidumbre en vez de mostrarla. El umbral para un contorno o una
// silueta sigue siendo una decisión de quien exporta, no del clasificador,
// y queda indicado en el nombre de la silueta y del contorno.
// =========================================================================

import { jacobiEigenDecomposition } from './linalg.js';
import { sampleRects } from '../js/trace-geometry.js';

/**
 * Media y covarianza (3x3, en RGB) de una clase, a partir de los píxeles
 * que caen dentro de sus rectángulos de entrenamiento. Varios rectángulos
 * cuentan como una sola muestra conjunta.
 */
function classStatsFromRegions(data, w, h, rects) {
    let s1 = 0, s2 = 0, s3 = 0, n = 0;

    const forEachRegionPixel = (fn) => {
        for (const rgn of rects) {
            const x0 = Math.max(0, Math.floor(rgn.x)), y0 = Math.max(0, Math.floor(rgn.y));
            const x1 = Math.min(w, Math.ceil(rgn.x + rgn.w)), y1 = Math.min(h, Math.ceil(rgn.y + rgn.h));
            for (let y = y0; y < y1; y++) {
                const row = y * w;
                for (let x = x0; x < x1; x++) fn((row + x) * 4);
            }
        }
    };

    forEachRegionPixel((idx) => { s1 += data[idx]; s2 += data[idx + 1]; s3 += data[idx + 2]; n++; });
    if (n < 9) return null;

    const mean = [s1 / n, s2 / n, s3 / n];

    let c00 = 0, c01 = 0, c02 = 0, c11 = 0, c12 = 0, c22 = 0;
    forEachRegionPixel((idx) => {
        const v1 = data[idx] - mean[0], v2 = data[idx + 1] - mean[1], v3 = data[idx + 2] - mean[2];
        c00 += v1 * v1; c01 += v1 * v2; c02 += v1 * v3;
        c11 += v2 * v2; c12 += v2 * v3; c22 += v3 * v3;
    });
    const div = Math.max(1, n - 1);
    const cov = [
        [c00 / div, c01 / div, c02 / div],
        [c01 / div, c11 / div, c12 / div],
        [c02 / div, c12 / div, c22 / div]
    ];

    return { mean, cov, n };
}

// Suelo de varianza (en unidades de nivel de gris al cuadrado) para
// regularizar la covarianza de una clase. Una zona de entrenamiento pequeña
// o casi uniforme da autovalores cercanos a 0; sin este suelo, invertir la
// covarianza dispararía la distancia de Mahalanobis a infinito y cualquier
// variación mínima de color quedaría fuera de la clase.
const CLASS_COV_FLOOR = 4;

/**
 * De {mean, cov} a lo que necesita el clasificador: la inversa de la
 * covarianza (por autovectores, para poder aplicar el suelo de
 * regularización a cada autovalor por separado) y el logaritmo de su
 * determinante, que es el término de normalización de la verosimilitud
 * gaussiana.
 */
function classifierFromStats(stats) {
    const eigen = jacobiEigenDecomposition(stats.cov);
    const V = eigen.vectors;

    const invCov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    let logDet = 0;
    for (let k = 0; k < 3; k++) {
        const lambda = Math.max(eigen.values[k], CLASS_COV_FLOOR);
        logDet += Math.log(lambda);
        const invLambda = 1 / lambda;
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) invCov[i][j] += V[i][k] * invLambda * V[j][k];
        }
    }
    return { mean: stats.mean, invCov, logDet, n: stats.n };
}

/**
 * Clasificador supervisado de máxima verosimilitud (Montero Ruiz et al.,
 * 1998, "Técnicas digitales para la elaboración de calcos de arte
 * rupestre", Trabajos de Prehistoria 55(1); Rogerio-Candelera & Élez
 * Villar, sobre el calco del cáprido de la Sala de la Hoya, Altamira).
 *
 * Sustituye por completo al k-medias no supervisado de versiones
 * anteriores. Aquel partía los píxeles en dos grupos "porque sí" y luego
 * adivinaba cuál llamar "pintura" — fallaba de forma sistemática cuando el
 * soporte tenía un tono parecido al pigmento (pintura roja sobre roca
 * rojiza), precisamente el caso que motivó este cambio. Aquí no hay nada
 * que adivinar: el usuario marca zonas que sabe con certeza que son
 * pintura y zonas que sabe que son soporte, y cada clase se modela como una
 * gaussiana en RGB (media + covarianza) entrenada solo con esas zonas.
 *
 * No hay un PCA previo para "descorrelacionar las bandas": la distancia de
 * Mahalanobis que usa el clasificador ya es invariante ante cualquier
 * rotación o reescalado del espacio de color (la inversión de la
 * covarianza hace ese trabajo internamente), así que sería un paso extra
 * sin efecto en el resultado.
 */
export function computeShapeConstants(data, w, h, regions, multiSupport = false) {
    if (!regions || !regions.pintura || !regions.pintura.length || !regions.soporte || !regions.soporte.length) {
        throw new Error("Marca al menos una zona de pintura y una de soporte antes de calcular.");
    }

    const fit = (marks, separateSupport = false) => {
        const stats = classStatsFromRegions(data, w, h, sampleRects(marks, w, h));
        if (!stats) {
            const error = new Error("Las zonas marcadas son demasiado pequeñas. Marca zonas más grandes o añade más.");
            if (separateSupport) error.code = 'small-support';
            throw error;
        }
        return classifierFromStats(stats);
    };
    const pintura = fit(regions.pintura);
    if (!multiSupport || regions.soporte.length === 1) {
        return { classes: { pintura, soporte:fit(regions.soporte) } };
    }

    // Un perfil por gesto, no por fila del pincel. Los tamaños de las marcas
    // no son una estimación de la frecuencia de cada tono en la pared.
    const profiles = regions.soporte.map(mark => fit([mark], true));
    const n = profiles.reduce((sum, profile) => sum + profile.n, 0);
    return { classes: { pintura, soporte: { n, profiles } } };
}

function distanceSquared(cls, r, g, b) {
    const d1 = r - cls.mean[0], d2 = g - cls.mean[1], d3 = b - cls.mean[2];
    const ic = cls.invCov;
    return d1 * (ic[0][0] * d1 + ic[0][1] * d2 + ic[0][2] * d3) +
        d2 * (ic[1][0] * d1 + ic[1][1] * d2 + ic[1][2] * d3) +
        d3 * (ic[2][0] * d1 + ic[2][1] * d2 + ic[2][2] * d3);
}

// Criterio de rechazo heurístico en el espacio RGB de cada clase.
// Si ambas muestras quedan lejos, el cociente por sí solo engaña:
// dos verosimilitudes diminutas pueden producir un resultado cercano a 1.
const MAX_DISTANCE_SQUARED = 4 ** 2;

/**
 * Devuelve null si el color queda fuera de ambas clases.
 * Probabilidad continua (0–1) de que un píxel sea pigmento: el cociente de
 * verosimilitudes de las dos gaussianas entrenadas, con prioris iguales
 * (no se asume de antemano que la pintura ocupe más o menos área que el
 * soporte). 0,5 es el punto de máxima ambigüedad entre ambas clases.
 */
export function pigmentProbability(shape, r, g, b) {
    const { pintura, soporte } = shape.classes;
    const dp = distanceSquared(pintura, r, g, b);
    if (soporte.profiles) {
        // Mezcla de densidades gaussianas con igual peso dentro del soporte.
        // El factor (2π)^(-3/2) es común. Se conservan las dos prioris 1/2.
        let nearest = dp, sum = 0;
        for (const profile of soporte.profiles) {
            const d = distanceSquared(profile, r, g, b);
            nearest = Math.min(nearest, d);
            sum += Math.exp(-.5 * (d + profile.logDet));
        }
        // Al menos una densidad está dentro del límite de 4 desviaciones.
        // Así no se divide entre dos densidades que han caído a cero.
        if (nearest > MAX_DISTANCE_SQUARED) return null;
        const paint = Math.exp(-.5 * (dp + pintura.logDet));
        return paint / (paint + sum / soporte.profiles.length);
    }
    const ds = distanceSquared(soporte, r, g, b);
    if (Math.min(dp, ds) > MAX_DISTANCE_SQUARED) return null;
    const logLPintura = -0.5 * (dp + pintura.logDet);
    const logLSoporte = -0.5 * (ds + soporte.logDet);
    return 1 / (1 + Math.exp(logLSoporte - logLPintura));
}

/**
 * Banda alrededor de 0,5 que se cuenta como "ambiguo": ni el clasificador
 * tiene un favorito claro. No depende del umbral de exportación (ese lo
 * elige quien exporta, para la silueta o el contorno); esto mide la
 * incertidumbre propia de la clasificación, así que sirve como aviso de
 * calidad independiente de dónde se corte después.
 */
export const AMBIGUITY_BAND = 0.15;

// Rampa del mapa de calor: del acento cian de la interfaz (probabilidad
// alta) a un violeta oscuro apenas visible (probabilidad baja), para que el
// mapa se lea con la misma lógica cromática que el resto de la aplicación.
const HEATMAP_LOW = [24, 18, 36], HEATMAP_HIGH = [98, 201, 191];

export function applyShapeProbability(srcData, dst, count, shape, dstChannels) {
    for (let i = 0; i < count; i++) {
        const s = i * 4;
        const prob = pigmentProbability(shape, srcData[s], srcData[s + 1], srcData[s + 2]);
        const d = i * dstChannels;
        if (prob === null) {
            dst[d] = dst[d + 1] = dst[d + 2] = 128; // sin clasificar
            if (dstChannels === 4) dst[d + 3] = 255;
            continue;
        }
        dst[d] = Math.round(HEATMAP_LOW[0] + (HEATMAP_HIGH[0] - HEATMAP_LOW[0]) * prob);
        dst[d + 1] = Math.round(HEATMAP_LOW[1] + (HEATMAP_HIGH[1] - HEATMAP_LOW[1]) * prob);
        dst[d + 2] = Math.round(HEATMAP_LOW[2] + (HEATMAP_HIGH[2] - HEATMAP_LOW[2]) * prob);
        if (dstChannels === 4) dst[d + 3] = 255;
    }
}

/**
 * Silueta recortada: el umbral es la única frontera nítida de todo el
 * proceso, y es una elección de quien exporta, no del algoritmo. Requiere
 * canal alfa: fuera del umbral el píxel queda transparente.
 */
export function applyShapeSilhouette(srcData, dst, count, shape, threshold, dstChannels) {
    for (let i = 0; i < count; i++) {
        const s = i * 4;
        const prob = pigmentProbability(shape, srcData[s], srcData[s + 1], srcData[s + 2]);
        const d = i * dstChannels;
        const inside = prob !== null && prob >= threshold;
        dst[d] = srcData[s]; dst[d + 1] = srcData[s + 1]; dst[d + 2] = srcData[s + 2];
        dst[d + 3] = inside ? 255 : 0;
    }
}
