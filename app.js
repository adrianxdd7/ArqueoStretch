/* =========================================================================
 * ArqueoStretch - app.js
 * Punto de entrada: arranca la interfaz y registra el service worker.
 * La interfaz, el pipeline de GPU y la coordinación con el worker de
 * procesamiento viven en js/ — ver "Estructura del proyecto" en el README.
 * ========================================================================= */

// APP_VERSION se define en version.js, cargado antes que este script.

import { UIController } from './js/ui-controller.js';

import { initStudio } from './js/studio.js';

window.addEventListener('DOMContentLoaded', () => {
    UIController.init();
    if (UIController.offscreenCanvas && location.hash !== '#clasica') initStudio();

    // Funcionamiento sin conexión: imprescindible para trabajo de campo en
    // cuevas y abrigos, donde no hay cobertura.
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('sw.js').catch(() => { /* sin conexión offline, la app sigue funcionando */ });
    }
});
