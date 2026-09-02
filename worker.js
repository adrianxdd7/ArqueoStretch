// =========================================================================
// ArqueoStretch - worker.js
//
// CÓMO FUNCIONA ESTE ARCHIVO
//
// El estiramiento por descorrelación es, para cada píxel, esto:
//
//     salida = M · (entrada - media) + media
//
// donde M es una matriz 3x3 y "media" un vector, ambos calculados a partir
// de las estadísticas de la imagen completa. Es decir: una vez se conocen
// esas constantes, CADA PÍXEL ES INDEPENDIENTE DE LOS DEMÁS.
//
// De esa propiedad salen las dos capacidades de esta versión:
//
//   1. No hace falta guardar la imagen en arrays de float intermedios.
//      Antes se reservaban seis Float32Array del tamaño de la imagen
//      (24 bytes por píxel). Ahora se recorre la imagen leyendo los bytes
//      originales y escribiendo los de salida, sin nada en medio.
//
//   2. La imagen se puede procesar por bandas horizontales, una cada vez,
//      con memoria constante. Eso es lo que permite exportar a resolución
//      completa sin límite práctico de tamaño.
//
// Las constantes se calculan sobre la previsualización y se reutilizan tal
// cual en la exportación. No es un atajo: la matriz de covarianza es una
// estimación estadística, y con dos millones de píxeles de muestra el error
// sobre los autovectores está en el orden del 0,07 %. Reutilizarlas además
// garantiza que el archivo exportado sea exactamente lo que se vio en
// pantalla, que en documentación arqueológica importa más que el decimal.
//
// Este archivo es solo el punto de entrada del Worker: despacha los
// mensajes y dirige el pipeline de exportación por bandas. Las matemáticas
// viven en worker/ — ver "Estructura del proyecto" en el README.
// =========================================================================

import { buildLevelsLut, applyConstants, computeConstants } from './worker/stretch.js';
import {
    computeShapeConstants, pigmentProbability, applyShapeProbability,
    applyShapeSilhouette, AMBIGUITY_BAND
} from './worker/shape-classifier.js';
import { morphologicalOpen } from './worker/morphology.js';
import { applyStructuralScaled } from './worker/structural-filters.js';
import { PngWriter } from './worker/png-writer.js';

const WORKER_VERSION = "0.6";

// Píxeles por banda en la exportación. Una banda de 4 Mpx ocupa unos 16 MB
// en RGBA, que cabe holgadamente en cualquier dispositivo.
const STRIP_TARGET_PIXELS = 4000000;

const KNOWN_FILTERS = [
    'yds', 'ybr', 'ybk', 'yre',
    'lab', 'lds', 'lre',
    'crgb', 'pca_rgb', 'yuv_stretch'
];

// -------------------------------------------------------------------------
// MENSAJES
// -------------------------------------------------------------------------
self.onmessage = function (e) {
    const data = e.data || {};
    if (data.type === 'export') {
        handleExport(data).catch(err => {
            self.postMessage({
                type: 'export',
                error: (err && err.message) ? err.message : String(err),
                jobId: data.jobId
            });
        });
        return;
    }
    if (data.type === 'shape') {
        handleShapeCompute(data);
        return;
    }
    if (data.type === 'shape_clean') {
        handleShapeClean(data);
        return;
    }
    handleProcess(data);
};

self.onerror = function () {
    self.postMessage({ error: "Error interno del procesador de imagen.", version: null });
};

function handleProcess(data) {
    const version = data.version;
    try {
        const { imgData, filter, targetStd, roi } = data;

        if (!imgData || !imgData.data || imgData.width <= 0 || imgData.height <= 0) {
            throw new Error("La estructura de la imagen recibida no es válida.");
        }
        const w = imgData.width, h = imgData.height;
        const numPixels = w * h;
        if (imgData.data.length < numPixels * 4) {
            throw new Error("Los datos de la imagen están incompletos.");
        }

        const constants = computeConstants(imgData.data, w, h, filter, targetStd, roi);

        const dstUint8 = new Uint8ClampedArray(numPixels * 4);
        applyConstants(imgData.data, dstUint8, numPixels, constants, 4, null);

        self.postMessage({ dstUint8, constants, version }, [dstUint8.buffer]);

    } catch (err) {
        self.postMessage({
            error: (err && err.message) ? err.message : String(err),
            version
        });
    }
}

/**
 * Clasificación pintura/soporte sobre la previsualización: entrena el
 * clasificador con las zonas marcadas por el usuario y devuelve de paso el
 * mapa de probabilidad a esa misma resolución, para que la interfaz pueda
 * dibujar el mapa de calor sin tener que volver a pedirlo.
 */
function handleShapeCompute(data) {
    const version = data.version;
    try {
        const { imgData, regions } = data;
        if (!imgData || !imgData.data || imgData.width <= 0 || imgData.height <= 0) {
            throw new Error("La estructura de la imagen recibida no es válida.");
        }
        const w = imgData.width, h = imgData.height;
        const numPixels = w * h;
        if (imgData.data.length < numPixels * 4) {
            throw new Error("Los datos de la imagen están incompletos.");
        }

        const shapeConstants = computeShapeConstants(imgData.data, w, h, regions);

        const probability = new Uint8Array(numPixels);
        let nPintura = 0, nAmbiguous = 0;
        for (let i = 0; i < numPixels; i++) {
            const s = i * 4;
            const p = pigmentProbability(shapeConstants, imgData.data[s], imgData.data[s + 1], imgData.data[s + 2]);
            const p255 = Math.round(255 * p);
            probability[i] = p255;
            if (p255 >= 128) nPintura++;
            if (Math.abs(p - 0.5) <= AMBIGUITY_BAND) nAmbiguous++;
        }
        shapeConstants.nPintura = nPintura;
        shapeConstants.nAmbiguous = nAmbiguous;
        shapeConstants.nTotal = numPixels;

        self.postMessage({ type: 'shape', shapeConstants, probability, width: w, height: h, version }, [probability.buffer]);

    } catch (err) {
        self.postMessage({
            type: 'shape',
            error: (err && err.message) ? err.message : String(err),
            version
        });
    }
}

/**
 * Limpieza morfológica sobre la vista previa: a partir del mapa de
 * probabilidad ya calculado (no hace falta reclasificar), recorta por
 * umbral y aplica la apertura. Es rápido porque solo toca la máscara
 * binaria, nunca los píxeles de color originales.
 */
function handleShapeClean(data) {
    const version = data.version;
    try {
        const { probability, width, height, threshold, radius } = data;
        if (!probability || width <= 0 || height <= 0) {
            throw new Error("No hay mapa de probabilidad que limpiar.");
        }

        const n = width * height;
        const t = Math.round((isFinite(threshold) ? threshold : 0.5) * 255);
        const mask = new Uint8Array(n);
        for (let i = 0; i < n; i++) mask[i] = (probability[i] >= t) ? 255 : 0;

        const cleaned = morphologicalOpen(mask, width, height, Math.max(0, Math.round(radius) || 0));

        self.postMessage({ type: 'shape_clean', mask: cleaned, width, height, version }, [cleaned.buffer]);
    } catch (err) {
        self.postMessage({
            type: 'shape_clean',
            error: (err && err.message) ? err.message : String(err),
            version
        });
    }
}

/**
 * EXPORTACIÓN A RESOLUCIÓN COMPLETA
 *
 * Decodifica el archivo original, lo recorre por bandas horizontales y va
 * escribiendo el PNG fila a fila. La memoria en uso no depende del tamaño
 * de la imagen, solo del de la banda.
 */
async function handleExport(job) {
    const { jobId, blob, constants, kind, amount, levels, previewWidth } = job;
    const mode = job.mode || 'processed';

    const report = (stage, progress) => {
        self.postMessage({ type: 'export-progress', jobId, stage, progress });
    };

    report('decodificando', 0);

    let bitmap;
    try {
        bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch (err) {
        throw new Error("No se pudo volver a abrir la imagen original para exportarla.");
    }

    const W = bitmap.width, H = bitmap.height;
    if (!W || !H) throw new Error("La imagen original no tiene dimensiones utilizables.");

    if (kind === 'shape_probability' || kind === 'shape_silhouette') {
        return handleShapeExport(job, bitmap, W, H, report);
    }

    const levelsLut = buildLevelsLut(levels);
    const isStructural = (kind === 'dog' || kind === 'unsharp_mask');

    // Los radios del filtro estructural están definidos sobre la
    // previsualización. Si no se escalan, el efecto sale mucho más fino que
    // el que el usuario aprobó en pantalla.
    const resScale = (isStructural && previewWidth > 0) ? (W / previewWidth) : 1;
    const margin = isStructural ? Math.ceil(2 * 4.0 * resScale) + 2 : 0;

    let stripRows = Math.max(1, Math.floor(STRIP_TARGET_PIXELS / W));
    if (stripRows > H) stripRows = H;

    const canvas = new OffscreenCanvas(W, Math.min(H, stripRows + margin * 2));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error("No se pudo preparar el lienzo de trabajo.");

    // La comparativa lado a lado se arma fila a fila: no hace falta un
    // lienzo del doble de ancho, que es justo lo que reventaba el límite
    // del navegador con fotos grandes.
    const outW = (mode === 'combined') ? W * 2 : W;
    const png = new PngWriter(outW, H);
    const rgbRow = new Uint8Array(outW * 3);
    const stripOut = new Uint8Array(W * stripRows * 3);

    for (let y0 = 0; y0 < H; y0 += stripRows) {
        const rows = Math.min(stripRows, H - y0);

        const readY0 = Math.max(0, y0 - margin);
        const readY1 = Math.min(H, y0 + rows + margin);
        const readRows = readY1 - readY0;

        canvas.height = readRows;
        ctx.clearRect(0, 0, W, readRows);
        ctx.drawImage(bitmap, 0, readY0, W, readRows, 0, 0, W, readRows);
        const src = ctx.getImageData(0, 0, W, readRows).data;

        const skip = y0 - readY0;

        if (mode !== 'original') {
            if (isStructural) {
                const scaled = {
                    a: (kind === 'dog' ? 1.2 : 1.8) * resScale,
                    b: 4.0 * resScale
                };
                applyStructuralScaled(src, W, readRows, skip, rows, stripOut, 3,
                                      kind, amount, levelsLut, scaled);
            } else {
                // Se salta el margen de lectura: solo interesan las filas útiles.
                applyConstants(src.subarray(skip * W * 4), stripOut, W * rows,
                               constants, 3, levelsLut);
            }
        }

        for (let r = 0; r < rows; r++) {
            if (mode === 'processed') {
                rgbRow.set(stripOut.subarray(r * W * 3, (r + 1) * W * 3));
            } else {
                // Filas del original, sin transformar ni ajustar niveles.
                const s0 = (skip + r) * W * 4;
                const base = (mode === 'combined') ? W * 3 : 0;
                for (let x = 0; x < W; x++) {
                    const si = s0 + x * 4, di = x * 3;
                    rgbRow[di] = src[si];
                    rgbRow[di + 1] = src[si + 1];
                    rgbRow[di + 2] = src[si + 2];
                }
                if (mode === 'combined') {
                    rgbRow.set(stripOut.subarray(r * W * 3, (r + 1) * W * 3), base);
                }
            }
            await png.writeRow(rgbRow);
        }

        report('procesando', (y0 + rows) / H);
    }

    bitmap.close();
    canvas.width = canvas.height = 0;

    report('comprimiendo', 1);
    const out = await png.finish();

    self.postMessage({ type: 'export', jobId, blob: out, width: outW, height: H });
}

/**
 * Exportación a resolución completa del mapa de probabilidad o de la
 * silueta recortada. Reutiliza la clasificación (medias, autovectores y
 * centroides) calculada sobre la previsualización, igual que el resto de la
 * aplicación reutiliza las constantes de color: el resultado exportado es
 * el mismo que se vio en pantalla, solo que a resolución completa.
 */
async function handleShapeExport(job, bitmap, W, H, report) {
    const { kind, cleanupEnabled } = job;
    const isSilhouette = (kind === 'shape_silhouette');

    // El mapa de probabilidad se exporta siempre sin limpiar: es la
    // referencia cruda que sirve para ajustar el umbral y decidir si hace
    // falta más limpieza, así que limpiarlo de antemano le quitaría el
    // sentido. La limpieza, cuando está activada, solo afecta a la silueta
    // (y, en la vista previa, al contorno vectorial).
    if (isSilhouette && cleanupEnabled) {
        return handleShapeExportCleaned(job, bitmap, W, H, report);
    }
    return handleShapeExportPlain(job, bitmap, W, H, report);
}

async function handleShapeExportPlain(job, bitmap, W, H, report) {
    const { jobId, kind, shapeConstants, shapeThreshold, colorConstants } = job;
    if (!shapeConstants) throw new Error("Todavía no se ha calculado la clasificación pintura/soporte.");

    const isSilhouette = (kind === 'shape_silhouette');
    const channels = isSilhouette ? 4 : 3;

    let stripRows = Math.max(1, Math.floor(STRIP_TARGET_PIXELS / W));
    if (stripRows > H) stripRows = H;

    const canvas = new OffscreenCanvas(W, Math.min(H, stripRows));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error("No se pudo preparar el lienzo de trabajo.");

    const png = new PngWriter(W, H, isSilhouette);
    const outRow = new Uint8Array(W * channels);
    const stripOut = new Uint8Array(W * stripRows * channels);
    // El clasificador se entrenó sobre la imagen ya realzada, no sobre el
    // RGB en bruto del archivo: hay que reproducir aquí la misma
    // transformación de color antes de clasificar cada píxel, igual que
    // hace la exportación normal de la imagen procesada.
    const transformed = colorConstants ? new Uint8ClampedArray(W * stripRows * 4) : null;

    for (let y0 = 0; y0 < H; y0 += stripRows) {
        const rows = Math.min(stripRows, H - y0);

        canvas.height = rows;
        ctx.clearRect(0, 0, W, rows);
        ctx.drawImage(bitmap, 0, y0, W, rows, 0, 0, W, rows);
        const src = ctx.getImageData(0, 0, W, rows).data;

        let classifyInput = src;
        if (colorConstants) {
            applyConstants(src, transformed, W * rows, colorConstants, 4, null);
            classifyInput = transformed;
        }

        if (isSilhouette) {
            // classifyInput decide qué es pintura; src conserva el color
            // real de la foto para pintarlo dentro de la silueta.
            applyShapeSilhouette(classifyInput, src, stripOut, W * rows, shapeConstants, shapeThreshold, channels);
        } else {
            applyShapeProbability(classifyInput, stripOut, W * rows, shapeConstants, channels);
        }

        for (let r = 0; r < rows; r++) {
            outRow.set(stripOut.subarray(r * W * channels, (r + 1) * W * channels));
            await png.writeRow(outRow);
        }

        report('procesando', (y0 + rows) / H);
    }

    bitmap.close();
    canvas.width = canvas.height = 0;

    report('comprimiendo', 1);
    const out = await png.finish();

    self.postMessage({ type: 'export', jobId, blob: out, width: W, height: H });
}

/**
 * Silueta a resolución completa con limpieza morfológica. A diferencia del
 * resto del pipeline de exportación, la apertura no se puede calcular banda
 * a banda: la dilatación de un píxel puede depender de vecinos a más de
 * una banda de distancia, y sobre todo el filtrado por componentes conexas
 * de la fase siguiente necesita ver la máscara entera para no partir una
 * figura en dos por el borde de una banda.
 *
 * La máscara en sí es barata de tener entera en memoria (1 byte por
 * píxel: 50 MB en una foto de 50 Mpx, nada que ver con los 200 MB que
 * costaría el RGBA completo), así que la solución es: una primera pasada
 * banda a banda que solo construye la máscara binaria, se limpia entera de
 * una vez, y una segunda pasada banda a banda que vuelve a decodificar el
 * original para completar el color y escribir el PNG. Cuesta decodificar
 * la imagen dos veces en vez de una, pero mantiene la memoria acotada al
 * tamaño de una banda más la propia máscara, igual que el resto del
 * pipeline.
 */
async function handleShapeExportCleaned(job, bitmap, W, H, report) {
    const { jobId, shapeConstants, shapeThreshold, morphRadius, previewWidth, colorConstants } = job;
    if (!shapeConstants) throw new Error("Todavía no se ha calculado la clasificación pintura/soporte.");

    const resScale = (previewWidth > 0) ? (W / previewWidth) : 1;
    const radius = Math.max(0, Math.round((morphRadius || 0) * resScale));

    let stripRows = Math.max(1, Math.floor(STRIP_TARGET_PIXELS / W));
    if (stripRows > H) stripRows = H;

    const canvas = new OffscreenCanvas(W, Math.min(H, stripRows));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error("No se pudo preparar el lienzo de trabajo.");

    // El clasificador se entrenó sobre la imagen ya realzada: hay que
    // reproducir aquí la misma transformación antes de decidir qué píxel
    // entra en la máscara, igual que en la variante sin limpieza.
    const transformed = colorConstants ? new Uint8ClampedArray(W * stripRows * 4) : null;

    // --- Pasada 1: construir la máscara binaria completa ---
    const t = shapeThreshold;
    const mask = new Uint8Array(W * H);
    for (let y0 = 0; y0 < H; y0 += stripRows) {
        const rows = Math.min(stripRows, H - y0);
        canvas.height = rows;
        ctx.clearRect(0, 0, W, rows);
        ctx.drawImage(bitmap, 0, y0, W, rows, 0, 0, W, rows);
        const src = ctx.getImageData(0, 0, W, rows).data;

        let classifyInput = src;
        if (colorConstants) {
            applyConstants(src, transformed, W * rows, colorConstants, 4, null);
            classifyInput = transformed;
        }

        for (let r = 0; r < rows; r++) {
            const rowOff = (y0 + r) * W;
            for (let x = 0; x < W; x++) {
                const s = (r * W + x) * 4;
                const prob = pigmentProbability(shapeConstants, classifyInput[s], classifyInput[s + 1], classifyInput[s + 2]);
                mask[rowOff + x] = (prob >= t) ? 255 : 0;
            }
        }
        report('analizando', (y0 + rows) / H * 0.4);
    }

    const cleaned = morphologicalOpen(mask, W, H, radius);

    // --- Pasada 2: volver a decodificar y escribir el PNG con la máscara limpia ---
    const png = new PngWriter(W, H, true);
    const outRow = new Uint8Array(W * 4);

    for (let y0 = 0; y0 < H; y0 += stripRows) {
        const rows = Math.min(stripRows, H - y0);
        canvas.height = rows;
        ctx.clearRect(0, 0, W, rows);
        ctx.drawImage(bitmap, 0, y0, W, rows, 0, 0, W, rows);
        const src = ctx.getImageData(0, 0, W, rows).data;

        for (let r = 0; r < rows; r++) {
            const rowOff = (y0 + r) * W;
            for (let x = 0; x < W; x++) {
                const s = (r * W + x) * 4, d = x * 4;
                outRow[d] = src[s]; outRow[d + 1] = src[s + 1]; outRow[d + 2] = src[s + 2];
                outRow[d + 3] = cleaned[rowOff + x];
            }
            await png.writeRow(outRow);
        }
        report('procesando', 0.4 + (y0 + rows) / H * 0.6);
    }

    bitmap.close();
    canvas.width = canvas.height = 0;

    report('comprimiendo', 1);
    const out = await png.finish();

    self.postMessage({ type: 'export', jobId, blob: out, width: W, height: H });
}
