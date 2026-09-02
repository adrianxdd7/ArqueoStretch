// =========================================================================
// ArqueoStretch - js/dom.js
// Caché de referencias al DOM. Antes había más de 100 document.getElementById
// repartidos, varios dentro de funciones que se ejecutan en cada render.
// =========================================================================
const _elCache = new Map();
export function el(id) {
    if (!_elCache.has(id)) _elCache.set(id, document.getElementById(id));
    return _elCache.get(id);
}
