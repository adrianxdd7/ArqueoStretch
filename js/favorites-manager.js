// =========================================================================
// ArqueoStretch - js/favorites-manager.js
// Biblioteca de configuraciones guardadas
// =========================================================================
import { el } from './dom.js';
import { clampToSlider } from './sliders.js';
import { VALID_FILTERS } from './filters.js';
import { Dialog } from './dialog.js';
import { UIController } from './ui-controller.js';
import { ExportManager } from './export-manager.js';

export const FavoritesManager = {
    STORAGE_KEY: 'arqueostretch_favs',
    favorites: {},

    load() {
        let stored = null;
        try {
            stored = localStorage.getItem(this.STORAGE_KEY);
        } catch (err) {
            // Modo privado o almacenamiento bloqueado: se sigue funcionando
            // en memoria, solo que sin persistencia.
            this.favorites = {};
            this.updateDropdowns();
            return;
        }

        if (stored) {
            try { this.favorites = JSON.parse(stored) || {}; } catch (err) { this.favorites = {}; }
        }
        this.updateDropdowns();
    },

    persist() {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.favorites));
            return true;
        } catch (err) {
            UIController.updateStatus("No se pudo guardar en este navegador (almacenamiento lleno o bloqueado).", "error");
            return false;
        }
    },

    async saveActive() {
        const name = await Dialog.prompt("¿Con qué nombre quieres guardar esta configuración?", "", "Guardar configuración");
        if (!name) return;

        if (Object.prototype.hasOwnProperty.call(this.favorites, name)) {
            const ok = await Dialog.confirm(
                `Ya existe una configuración llamada "${name}".\n\n¿Quieres sobrescribirla?`,
                "Nombre repetido",
                { okLabel: 'Sobrescribir', danger: true }
            );
            if (!ok) return;
        }

        const snapshot = UIController.getActiveConfig();
        this.favorites[name] = {
            filter: snapshot.filter,
            intensity: snapshot.intensity,   // valor efectivo del algoritmo
            black: snapshot.black,
            gamma: snapshot.gamma,
            white: snapshot.white
        };

        if (this.persist()) {
            this.updateDropdowns();
            el('favSelectSimple').value = name;
            if (el('favSelectPro')) el('favSelectPro').value = name;
            UIController.updateStatus(`Configuración "${name}" guardada.`, "ok", { toast: true });
        }
    },

    async deleteSelected(selectId) {
        const selectEl = el(selectId);
        const name = selectEl ? selectEl.value : '';
        if (!name) {
            UIController.updateStatus("Selecciona primero una configuración guardada.", "warn");
            return;
        }

        const ok = await Dialog.confirm(
            `¿Seguro que quieres eliminar la configuración "${name}"?`,
            "Eliminar configuración",
            { okLabel: 'Eliminar', danger: true }
        );
        if (!ok) return;

        delete this.favorites[name];
        if (this.persist()) {
            this.updateDropdowns();
            UIController.updateStatus(`Configuración "${name}" eliminada.`, "ok", { toast: true });
        }
    },

    exportLibrary() {
        const names = Object.keys(this.favorites);
        if (names.length === 0) {
            UIController.updateStatus("Todavía no has guardado ninguna configuración.", "warn");
            return;
        }
        const payload = { software: "ArqueoStretch", version: APP_VERSION, favorites: this.favorites };
        const blob = new Blob([JSON.stringify(payload, null, 4)], { type: "application/json" });
        ExportManager.downloadBlob(blob, "arqueostretch_biblioteca.json");
        UIController.updateStatus(`Biblioteca exportada (${names.length} configuraciones).`, "ok", { toast: true });
    },

    async importLibrary(file) {
        if (!file) return;
        try {
            const data = JSON.parse(await file.text());
            const incoming = (data && data.favorites) ? data.favorites : data;
            if (!incoming || typeof incoming !== 'object') throw new Error("estructura inválida");

            // Se valida cada entrada: una biblioteca con un algoritmo
            // desconocido dejaba el worker produciendo imágenes de basura.
            const limpio = {};
            let descartadas = 0;
            Object.keys(incoming).forEach(name => {
                const cfg = incoming[name];
                if (cfg && typeof cfg === 'object' && VALID_FILTERS.includes(cfg.filter)) {
                    limpio[name] = {
                        filter: cfg.filter,
                        intensity: parseFloat(cfg.intensity),
                        black: clampToSlider('sliderBlack', cfg.black, 0),
                        gamma: clampToSlider('sliderGamma', cfg.gamma, 100),
                        white: clampToSlider('sliderWhite', cfg.white, 255)
                    };
                } else {
                    descartadas++;
                }
            });

            const total = Object.keys(limpio).length;
            if (total === 0) {
                UIController.updateStatus("El archivo no contiene configuraciones válidas.", "error");
                return;
            }

            this.favorites = { ...this.favorites, ...limpio };
            if (this.persist()) {
                this.updateDropdowns();
                UIController.updateStatus(
                    `Importadas ${total} configuraciones` + (descartadas ? ` (${descartadas} descartadas por no ser válidas).` : '.'),
                    "ok", { toast: true }
                );
            }
        } catch (err) {
            UIController.updateStatus("No se pudo leer el archivo de biblioteca.", "error");
        }
    },

    updateDropdowns() {
        const selects = [el('favSelectSimple'), el('favSelectPro')].filter(Boolean);
        const names = Object.keys(this.favorites).sort((a, b) => a.localeCompare(b, 'es'));

        selects.forEach(select => {
            const previo = select.value;
            select.textContent = '';

            const placeholder = document.createElement('option');
            placeholder.value = '';
            placeholder.textContent = names.length
                ? '-- Usar una configuración guardada --'
                : '-- Todavía no hay ninguna guardada --';
            select.appendChild(placeholder);

            names.forEach(name => {
                const opt = document.createElement('option');
                opt.value = name;
                opt.textContent = name;
                select.appendChild(opt);
            });

            if (names.includes(previo)) select.value = previo;
        });
    },

    loadConfig(name) {
        const config = this.favorites[name];
        if (!config) {
            UIController.updateStatus("Esa configuración ya no existe.", "error");
            return;
        }
        if (UIController.applyConfigObject(config)) {
            UIController.updateStatus(`Configuración "${name}" aplicada.`, "ok", { toast: true });
        }
    }
};
