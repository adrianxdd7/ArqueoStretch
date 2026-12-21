// =========================================================================
// ArqueoStretch - worker/morphology.js
//
// LIMPIEZA MORFOLÓGICA DE LA MÁSCARA (pintura vs. soporte)
//
// La clasificación estadística en sí funciona bien; lo que queda es ruido
// moteado: textura y grietas de la roca que puntualmente caen del lado
// "pintura", repartidas por toda la imagen, no solo en los bordes de la
// figura real. Una apertura morfológica (erosión seguida de dilatación) lo
// resuelve sin tocar el clasificador: una mota de pocos píxeles desaparece
// en la erosión y no vuelve, mientras que una figura de tamaño normal
// pierde un borde muy fino en la erosión que la dilatación posterior le
// devuelve casi entero.
// =========================================================================

/**
 * Mínimo o máximo de una ventana deslizante de radio `radius`, en tiempo
 * O(n) para cualquier radio (cola monótona), en vez de recorrer la ventana
 * entera en cada posición. Los bordes se extienden repitiendo el valor
 * extremo (equivalente a CLAMP_TO_EDGE), para no encoger la máscara en los
 * bordes de la imagen.
 */
function slidingWindowPass(src, n, radius, out, useMax, padded, dq) {
    if (radius <= 0) { out.set(src.subarray(0, n)); return; }

    const win = 2 * radius + 1;
    padded.fill(src[0], 0, radius);
    padded.set(src.subarray(0, n), radius);
    padded.fill(src[n - 1], radius + n, padded.length);

    let lo = 0, hi = 0, outIdx = 0;
    for (let i = 0; i < padded.length; i++) {
        const v = padded[i];
        if (useMax) { while (hi > lo && padded[dq[hi - 1]] <= v) hi--; }
        else { while (hi > lo && padded[dq[hi - 1]] >= v) hi--; }
        dq[hi++] = i;
        if (dq[lo] <= i - win) lo++;
        if (i >= win - 1) out[outIdx++] = padded[dq[lo]];
    }
}

/**
 * Erosión (mínimo) o dilatación (máximo) 2D con elemento estructurante
 * cuadrado, separada en una pasada por filas y otra por columnas: válido
 * porque el mínimo/máximo de un rectángulo es el mínimo/máximo de los
 * mínimos/máximos de sus filas. Un cuadrado en vez de un disco es una
 * simplificación deliberada — con los radios pequeños que hacen falta aquí
 * (unos pocos píxeles) la diferencia visual es inapreciable, y a cambio el
 * filtro es independiente del radio en vez de crecer con su cuadrado.
 */
function morphPass(mask, w, h, radius, useMax, out, tmp) {
    const rowOut = new Uint8Array(w);
    const rowPad = new Uint8Array(w + 2 * radius);
    const colPad = new Uint8Array(h + 2 * radius);
    const dq = new Int32Array(Math.max(rowPad.length, colPad.length));
    for (let y = 0; y < h; y++) {
        slidingWindowPass(mask.subarray(y * w, y * w + w), w, radius, rowOut, useMax, rowPad, dq);
        tmp.set(rowOut, y * w);
    }

    const colBuf = new Uint8Array(h), colOut = new Uint8Array(h);
    for (let x = 0; x < w; x++) {
        for (let y = 0; y < h; y++) colBuf[y] = tmp[y * w + x];
        slidingWindowPass(colBuf, h, radius, colOut, useMax, colPad, dq);
        for (let y = 0; y < h; y++) out[y * w + x] = colOut[y];
    }
}

/**
 * Apertura morfológica: erosión seguida de dilatación con el mismo radio.
 * mask debe ser 0/255 por píxel (fuera/dentro de la clase "pintura").
 */
export function morphologicalOpen(mask, w, h, radius, opened = new Uint8Array(w * h)) {
    if (radius <= 0) {
        if (opened !== mask) opened.set(mask);
        return opened;
    }
    // Cada pasada lee todas las filas en tmp antes de escribir columnas.
    // Es seguro reutilizar el resultado de la erosión para la dilatación.
    const tmp = new Uint8Array(w * h);
    morphPass(mask, w, h, radius, false, opened, tmp);
    morphPass(opened, w, h, radius, true, opened, tmp);
    return opened;
}
