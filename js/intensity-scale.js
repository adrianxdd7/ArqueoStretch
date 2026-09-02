// =========================================================================
// ArqueoStretch - js/intensity-scale.js
//
// Escala de intensidad normalizada (0-100 %)
//
// El slider ahora es siempre 0-100 y cada algoritmo lo traduce a su propio
// rango. Antes el mismo número significaba cosas muy distintas según el
// filtro (targetStd directo en PCA, /10 en CRGB, /5 en DoG, /45 en Unsharp),
// así que cambiar de algoritmo daba saltos enormes sin tocar nada.
//
// El mapeo es logarítmico porque el efecto visual de la ganancia satura:
// con un mapeo lineal, la mitad inferior del recorrido no se notaba.
// =========================================================================
const INTENSITY_SCALES = {
    pca:     { min: 5,  max: 250 },
    dog:     { min: 20, max: 250 },
    unsharp: { min: 20, max: 250 }
};

function scaleFor(filter) {
    if (filter === 'dog') return INTENSITY_SCALES.dog;
    if (filter === 'unsharp_mask') return INTENSITY_SCALES.unsharp;
    return INTENSITY_SCALES.pca;
}

export function percentToValue(percent, filter) {
    const s = scaleFor(filter);
    const t = Math.max(0, Math.min(100, Number(percent) || 0)) / 100;
    return s.min * Math.pow(s.max / s.min, t);
}

export function valueToPercent(value, filter) {
    const s = scaleFor(filter);
    const v = Math.max(s.min, Math.min(s.max, Number(value) || s.min));
    return 100 * Math.log(v / s.min) / Math.log(s.max / s.min);
}
