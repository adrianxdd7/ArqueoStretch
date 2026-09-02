// =========================================================================
// ArqueoStretch - js/sliders.js
// Utilidades compartidas por todos los controles <input type="range">.
// =========================================================================
import { el } from './dom.js';

/**
 * Pinta el relleno del slider hasta su posición actual.
 * Los sliders nativos no muestran cuánto llevas recorrido; la variable
 * --fill la consume el track en styles.css.
 */
export function paintRange(sliderId) {
    const slider = el(sliderId);
    if (!slider) return;
    const min = parseFloat(slider.min) || 0;
    const max = parseFloat(slider.max) || 100;
    const val = parseFloat(slider.value);
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    slider.style.setProperty('--fill', Math.max(0, Math.min(100, pct)) + '%');
}

export function clampToSlider(sliderId, value, fallback) {
    const slider = el(sliderId);
    const n = parseFloat(value);
    if (!isFinite(n)) return fallback;
    return Math.max(parseFloat(slider.min), Math.min(parseFloat(slider.max), n));
}
