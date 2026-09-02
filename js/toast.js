// =========================================================================
// ArqueoStretch - js/toast.js
// Avisos flotantes sobre el visor
// El panel de telemetría está oculto en pantalla limpia, y un aria-live
// dentro de un display:none tampoco se anuncia: los errores no llegaban
// nunca al usuario de móvil.
// =========================================================================
import { el } from './dom.js';

export const Toast = {
    timer: null,

    show(message, kind, durationMs) {
        const node = el('viewerToast');
        if (!node) return;
        clearTimeout(this.timer);

        node.className = 'stage__toast';
        if (kind === 'error') node.classList.add('is-error');
        else if (kind === 'warn') node.classList.add('is-warn');
        else if (kind === 'ok') node.classList.add('is-ok');

        node.textContent = message;

        if (durationMs > 0) {
            this.timer = setTimeout(() => this.hide(), durationMs);
        }
    },

    hide() {
        const node = el('viewerToast');
        if (!node) return;
        clearTimeout(this.timer);
        node.classList.add('hidden');
    }
};
