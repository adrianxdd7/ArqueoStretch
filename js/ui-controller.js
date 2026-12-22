// =========================================================================
// ArqueoStretch - js/ui-controller.js
// Controlador principal de la interfaz
// =========================================================================
import { el } from './dom.js';
import { percentToValue, valueToPercent } from './intensity-scale.js';
import { readAnalysis } from './analysis-parameters.js';
import { structuralAmount } from '../worker/structural-filters.js';
import { VALID_FILTERS } from './filters.js';
import { paintRange, clampToSlider } from './sliders.js';
import { Dialog } from './dialog.js';
import { Toast } from './toast.js';
import { ImageLoader } from './image-loader.js';
import { WebGL2Pipeline } from './webgl-pipeline.js';
import { ResizerController } from './resizer-controller.js';
import { CameraController } from './camera-controller.js';
import { HistogramController } from './histogram-controller.js';
import { FavoritesManager } from './favorites-manager.js';
import { ZoomController } from './zoom-controller.js';
import { RoiSelector } from './roi-selector.js';
import { TrainingMarker } from './training-marker.js';
import { GPSManager } from './gps-manager.js';
import { ProcessingController } from './processing-controller.js';
import { ExportManager } from './export-manager.js';
import { ShapeExtractor } from './shape-extractor.js';

export const UIController = {
    currentOriginalData: null,
    currentProcessedData: null,
    processedFilter: null,
    currentAlgMode: 'pca_rgb',
    isLabMode: false,
    isHoldingOriginal: false,
    offscreenCanvas: null,
    sourceSize: null,
    sourceBlob: null,
    sourceInfo: null,
    annotations: null,
    currentConstants: null,
    restoredConstants: null,
    restoredRoi: null,
    reloadingSameImage: false,
    intensityTimer: null,

    // Las preferencias de la versión antigua imponían una vista reducida en PC.
    get QUALITY_KEY() {
        return matchMedia('(pointer: coarse)').matches
            ? 'arqueostretch_preview_quality' : 'arqueostretch_desktop_quality';
    },

    QUALITY_LEVELS: {
        baja:        1200000,
        equilibrada: 2500000,
        alta:        5000000,
        maxima:      12000000,
        // Reserva margen para el original, los resultados y las texturas.
        get native() { return navigator.deviceMemory && navigator.deviceMemory < 8 ? 32000000 : 64000000; }
    },

    /**
     * Elige un valor por defecto razonable la primera vez. No hay forma
     * fiable de medir la potencia de un dispositivo desde el navegador, así
     * que se combinan las pistas disponibles y se peca de prudente: siempre
     * se puede subir a mano, y una vista lenta da peor impresión que una
     * vista algo menos nítida.
     */
    detectDefaultQuality() {
        const memoria = navigator.deviceMemory || 0;        // solo lo da Chrome
        const nucleos = navigator.hardwareConcurrency || 0;
        const densidad = window.devicePixelRatio || 1;
        const esTactil = window.matchMedia('(pointer: coarse)').matches;

        if (!esTactil) {
            return 'native';
        }

        // Safari no expone deviceMemory, así que en iPhone hay que juzgar por
        // otras pistas. Una pantalla de alta densidad es buena señal: los
        // aparatos con dpr 3 son de gama alta o media-alta reciente.
        const modesto = (memoria > 0 && memoria < 4) || nucleos <= 2 || densidad < 2;
        return modesto ? 'baja' : 'equilibrada';
    },

    getPreviewQuality() {
        let guardada = null;
        try { guardada = localStorage.getItem(this.QUALITY_KEY); } catch (err) { /* modo privado */ }
        if (guardada && this.QUALITY_LEVELS[guardada]) return guardada;
        return this.detectDefaultQuality();
    },

    setPreviewQuality(nivel) {
        if (!this.QUALITY_LEVELS[nivel]) return;
        try { localStorage.setItem(this.QUALITY_KEY, nivel); } catch (err) { /* modo privado */ }
    },

    /**
     * RESOLUCIÓN DE TRABAJO
     *
     * Conservar el original permite inspección 1:1 en escritorio.
     * En equipos táctiles prima la respuesta del visor.
     * Al exportar, las constantes calculadas
     * aquí se aplican al archivo original a resolución completa, por bandas,
     * dentro del worker. Es como trabaja Lightroom: la vista y el
     * histograma salen de una previsualización, y la exportación aplica las
     * matemáticas al archivo original.
     */
    get PREVIEW_MAX_PIXELS() {
        const pixels = this.QUALITY_LEVELS[this.getPreviewQuality()];
        return matchMedia('(pointer: coarse)').matches ? Math.min(pixels, 12000000) : pixels;
    },

    // La intensidad se guarda como valor efectivo del algoritmo (igual que en
    // versiones anteriores) para que los códigos ASW1 y las bibliotecas ya
    // guardadas sigan funcionando.
    /**
     * PRESETS
     *
     * Cada uno lleva la muestra del pigmento al que apunta. La muestra no es
     * decoración: dice a qué familia de color va dirigido el realce, que es
     * justo lo que el usuario necesita saber para elegir. Sustituye a los
     * emojis, que se dibujan distinto en cada sistema operativo y compiten
     * con los colores de la propia fotografía.
     *
     * La intensidad se guarda como valor efectivo del algoritmo (igual que en
     * versiones anteriores) para que los códigos ASW1 y las bibliotecas ya
     * guardadas sigan funcionando.
     */
    presetOrder: [
        'rojo_oxido', 'rojo_degradado', 'amarillo_tenue', 'negro_carbon',
        'superposicion_colores', 'grabados_relieve', 'textura_erosionada', 'alto_contraste'
    ],

    presets: {
        rojo_oxido: {
            filter: 'yre', intensity: 15, black: 0, gamma: 100, white: 255,
            name: 'Rojo óxido, hematita tenue', short: 'Rojo óxido',
            swatch: '#9e3b26'
        },
        rojo_degradado: {
            filter: 'ybr', intensity: 15, black: 0, gamma: 100, white: 255,
            name: 'Rojo lavado o degradado', short: 'Rojo lavado',
            swatch: '#b57a68'
        },
        amarillo_tenue: {
            filter: 'yds', intensity: 15, black: 0, gamma: 100, white: 255,
            name: 'Amarillo, ocre o calcita velada', short: 'Amarillo',
            swatch: '#c9a03f'
        },
        negro_carbon: {
            filter: 'ybk', intensity: 15, black: 0, gamma: 100, white: 255,
            name: 'Carbón vegetal o negro desvaído', short: 'Carbón',
            swatch: '#35343a'
        },
        superposicion_colores: {
            filter: 'lab', intensity: 15, black: 0, gamma: 100, white: 255,
            name: 'Varias capas superpuestas', short: 'Capas',
            swatch: 'linear-gradient(135deg, #9e3b26 0 34%, #c9a03f 34% 67%, #35343a 67%)'
        },
        grabados_relieve: {
            filter: 'dog', intensity: 130, black: 0, gamma: 100, white: 255,
            name: 'Grabados e incisiones', short: 'Grabados',
            swatch: '#8c8377'
        },
        textura_erosionada: {
            filter: 'unsharp_mask', intensity: 180, black: 10, gamma: 105, white: 245,
            name: 'Textura erosionada, contorno difuso', short: 'Erosionado',
            swatch: '#6f7a80'
        },
        alto_contraste: {
            filter: 'crgb', intensity: 15, black: 10, gamma: 95, white: 245,
            name: 'Luz dura y sombra profunda', short: 'Contraste',
            swatch: 'linear-gradient(135deg, #efe6cd 0 50%, #2a2a2f 50%)'
        }
    },

    init() {
        el('versionLabel').textContent = 'v' + APP_VERSION;

        try {
            WebGL2Pipeline.init(el('canvasView'), {
                lost: () => this.updateStatus("Se ha perdido el contexto gráfico.", "warn"),
                failed: () => this.updateStatus("No se pudo recuperar el visor. Recarga la página.", "error"),
                restored: () => {
                    if (this.isHoldingOriginal || !this.currentProcessedData) {
                        WebGL2Pipeline.render(this.currentOriginalData, false, { black: 0, gamma: 1, white: 255 });
                    } else {
                        this.requestWebGLRender();
                    }
                    if (!ProcessingController.busy && !ExportManager.exporting) this.updateStatus("Listo", "ok");
                }
            });
        } catch (err) {
            this.showFatalError("ArqueoStretch no puede arrancar en este navegador.", err.message);
            return;
        }

        if (!ProcessingController.init()) return;

        FavoritesManager.load();
        this.renderPresetOptions();
        this.renderPresetButtonGrid();
        this.renderCleanPresetChips();
        ZoomController.init();
        ResizerController.init();
        RoiSelector.init();
        ShapeExtractor.init();
        TrainingMarker.init(ShapeExtractor);
        this.setupEventListeners();
        this.switchUIMode(false);
        this.offscreenCanvas = document.createElement('canvas');

        // La cámara ya no se enciende sola: al arrancar no hay nada que ver,
        // así que se explica qué hacer.
        const nativeMP = matchMedia('(pointer: coarse)').matches ? 12 : this.QUALITY_LEVELS.native / 1000000;
        el('previewQuality').querySelector('[value=native]').textContent = 'Original · hasta ' + nativeMP + ' Mpx';
        el('previewQuality').value = this.getPreviewQuality();
        const quick = el('quickQuality');
        for (const option of el('previewQuality').options) quick.add(option.cloneNode(true));
        quick.onchange = () => {
            el('previewQuality').value = quick.value;
            el('previewQuality').dispatchEvent(new Event('change', { bubbles:true }));
        };
        this.updatePreviewReadout(0, 0);

        el('videoPreview').classList.add('hidden');
        Toast.show("Abre una imagen o usa la cámara para empezar.", "info", 0);
        this.updateStatus("Listo", "ok");


    },

    showFatalError(title, detail) {
        const notice = document.createElement('div');
        notice.className = 'fatal';
        const h = document.createElement('h2');
        h.textContent = title;
        const p = document.createElement('p');
        p.textContent = detail || '';
        notice.appendChild(h);
        notice.appendChild(p);

        const container = el('mainContainer');
        if (container && container.parentNode) {
            container.parentNode.insertBefore(notice, container);
        } else {
            document.body.appendChild(notice);
        }
        this.updateStatus(title, "error");
    },

    /* ---------------- Configuración activa y validación ---------------- */

    getActiveFilter() {
        return this.isLabMode ? el('filterSelect').value : this.currentAlgMode;
    },

    getActiveConfig() {
        const filter = this.getActiveFilter();
        const percent = parseFloat(el('intensitySlider').value);
        return {
            filter,
            percent: Math.round(percent),
            intensity: Math.round(percentToValue(percent, filter) * 100) / 100,
            black: parseFloat(el('sliderBlack').value),
            gamma: parseFloat(el('sliderGamma').value),
            white: parseFloat(el('sliderWhite').value)
        };
    },

    /**
     * Punto único de entrada para cualquier configuración que venga de fuera:
     * códigos ASW1, favoritos de localStorage y JSON importados.
     * Antes cada camino asignaba los valores a los controles sin comprobar
     * nada, y un algoritmo inexistente producía una imagen de basura en
     * silencio.
     */
    applyConfigObject(cfg, { constants = null, roi, roiSource = null } = {}) {
        if (!cfg || typeof cfg !== 'object') {
            this.updateStatus("La configuración recibida no es válida.", "error");
            return false;
        }

        const filter = cfg.filter || cfg.algorithm;
        if (!VALID_FILTERS.includes(filter)) {
            this.updateStatus("Esa configuración usa un algoritmo que esta versión no reconoce.", "error");
            return false;
        }

        const levels = (cfg.levels && typeof cfg.levels === 'object') ? cfg.levels : cfg;

        // Se acepta tanto el porcentaje nuevo como el valor efectivo antiguo.
        let percent;
        if (isFinite(parseFloat(cfg.intensityPercent))) {
            percent = clampToSlider('intensitySlider', cfg.intensityPercent, 30);
        } else {
            const raw = parseFloat(cfg.intensity != null ? cfg.intensity : cfg.targetStd);
            percent = isFinite(raw) ? valueToPercent(raw, filter) : 30;
        }

        this.currentAlgMode = filter;
        if (this.isLabMode) el('filterSelect').value = filter;

        el('intensitySlider').value = Math.round(percent);
        el('sliderBlack').value = clampToSlider('sliderBlack', levels.black, 0);
        el('sliderGamma').value = clampToSlider('sliderGamma', levels.gamma, 100);
        el('sliderWhite').value = clampToSlider('sliderWhite', levels.white, 255);

        this.updateLevelLabels();
        this.updateInterfaceLabels();
        this.syncPresetUI();
        if (roi !== undefined) {
            const { width, height } = this.currentOriginalData;
            this.restoredRoi = roi ? roiSource : null;
            RoiSelector.restore(roi, true, width, height);
        }
        this.dispatchProcessing(constants);
        return true;
    },

    /* ---------------- Modos y etiquetas ---------------- */

    switchUIMode(toLab) {
        this.isLabMode = toLab;
        document.body.classList.toggle('pro-mode-active', toLab);

        const tabSimple = el('tabSimple');
        const tabPro = el('tabProfesional');
        const manualBtn = el('toggleManualBtn');
        const manualPanel = el('manualPanel');

        tabSimple.classList.toggle('active', !toLab);
        tabPro.classList.toggle('active', toLab);
        tabSimple.setAttribute('aria-selected', String(!toLab));
        tabPro.setAttribute('aria-selected', String(toLab));

        if (toLab) {
            el('wrapperSimple').classList.add('hidden');
            manualBtn.classList.remove('hidden');
            el('filterSelect').value = this.currentAlgMode;
            if (this.currentProcessedData) HistogramController.schedule();
        } else {
            el('wrapperSimple').classList.remove('hidden');
            manualBtn.classList.add('hidden');
            manualPanel.classList.add('hidden');
            manualBtn.setAttribute('aria-expanded', 'false');
            this.applyPresetValues();
        }
        this.updateInterfaceLabels();
    },

    /**
     * Extracción de figuras vive fuera de Simple/Profesional: es otra
     * herramienta, no un tercer modo de realce. Comparte el visor y la
     * imagen ya cargada, pero tiene su propio panel lateral.
     */
    isExtractionMode: false,

    switchAppMode(toExtraction) {
        this.isExtractionMode = toExtraction;
        document.body.classList.toggle('extraction-mode-active', toExtraction);

        el('appModeRealceBtn').classList.toggle('active', !toExtraction);
        el('appModeExtractionBtn').classList.toggle('active', toExtraction);
        el('appModeRealceBtn').setAttribute('aria-selected', String(!toExtraction));
        el('appModeExtractionBtn').setAttribute('aria-selected', String(toExtraction));

        el('realceModeTabs').classList.toggle('hidden', toExtraction);
        el('realcePanelCol').classList.toggle('hidden', toExtraction);
        el('extractionPanelCol').classList.toggle('hidden', !toExtraction);
    },

    updateInterfaceLabels() {
        const filterValue = this.getActiveFilter();
        const isColorSpaceAlgorithm = (filterValue !== 'dog' && filterValue !== 'unsharp_mask');

        el('labelIntensity').textContent = isColorSpaceAlgorithm
            ? "Intensidad del estiramiento PCA"
            : "Intensidad del filtro seleccionado";

        el('pcaHelpText').classList.toggle('hidden', !isColorSpaceAlgorithm);
        el('roiControlGroup').classList.toggle('hidden', !isColorSpaceAlgorithm);

        this.updateIntensityLabel();
    },

    updateIntensityLabel() {
        el('valIntensity').textContent = `${Math.round(parseFloat(el('intensitySlider').value))} %`;
        paintRange('intensitySlider');
    },

    applyPresetValues(presetKey) {
        // Sin clave explícita (al volver a modo simple) el modo profesional
        // manda y no se toca nada. Con clave explícita —una pastilla de la
        // barra limpia, por ejemplo— se aplica siempre.
        if (!presetKey && this.isLabMode) return;

        const pKey = presetKey || el('presetSelect').value;
        const config = this.presets[pKey];
        if (!config) return;

        el('presetSelect').value = pKey;
        this.currentAlgMode = config.filter;
        if (this.isLabMode) el('filterSelect').value = config.filter;

        el('intensitySlider').value = Math.round(valueToPercent(config.intensity, config.filter));
        el('sliderBlack').value = config.black;
        el('sliderGamma').value = config.gamma;
        el('sliderWhite').value = config.white;

        this.updateLevelLabels();
        this.updateInterfaceLabels();
        this.syncPresetUI();
        this.dispatchProcessing();
    },

    generateShareableCode() {
        const config = this.getActiveConfig();
        try {
            const payload = {
                v: APP_VERSION,
                filter: config.filter,
                intensity: config.intensity,
                intensityPercent: config.percent,
                black: config.black,
                gamma: config.gamma,
                white: config.white
            };
            el('shareCodeField').value = "ASW1:" + btoa(JSON.stringify(payload));
            this.updateStatus("Código generado. Cópialo para compartirlo.", "ok", { toast: true });
        } catch (err) {
            this.updateStatus("No se pudo generar el código.", "error");
        }
    },

    applyShareableCode() {
        const raw = el('shareCodeField').value.trim();
        if (!raw.startsWith("ASW1:")) {
            Dialog.alert(
                "El código que has pegado no empieza por «ASW1:», así que no es un código de configuración de ArqueoStretch.",
                "Código no reconocido"
            );
            return;
        }
        let parsed;
        try {
            parsed = JSON.parse(atob(raw.slice(5)));
        } catch (err) {
            Dialog.alert(
                "El código está incompleto o se ha copiado mal. Asegúrate de pegarlo entero, sin espacios ni saltos de línea de más.",
                "Código dañado"
            );
            return;
        }
        if (this.applyConfigObject(parsed)) {
            this.updateStatus("Código aplicado correctamente.", "ok", { toast: true });
        }
    },

    // El desplegable se construye desde la misma lista que las muestras, para
    // que no haya dos fuentes de verdad que se puedan desincronizar.
    renderPresetOptions() {
        const select = el('presetSelect');
        select.textContent = '';
        this.presetOrder.forEach(id => {
            const opt = document.createElement('option');
            opt.value = id;
            opt.textContent = this.presets[id].name;
            select.appendChild(opt);
        });
        select.value = this.presetOrder[0];
    },

    // Botón con muestra de pigmento + nombre.
    buildPigmentButton(id, className, useShortName) {
        const preset = this.presets[id];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = className;
        btn.dataset.value = id;
        btn.setAttribute('aria-label', preset.name);

        const swatch = document.createElement('span');
        swatch.className = className === 'chip' ? 'chip__swatch' : 'pigment__swatch';
        swatch.style.background = preset.swatch;
        btn.appendChild(swatch);

        const label = document.createElement('span');
        if (className !== 'chip') label.className = 'pigment__name';
        label.textContent = useShortName ? preset.short : preset.name;
        btn.appendChild(label);

        btn.addEventListener('click', () => this.applyPresetValues(id));
        return btn;
    },

    renderPresetButtonGrid() {
        const grid = el('presetButtonGrid');
        grid.textContent = '';
        this.presetOrder.forEach(id => {
            grid.appendChild(this.buildPigmentButton(id, 'pigment', false));
        });
    },

    renderCleanPresetChips() {
        const strip = el('cleanPresetsScroll');
        strip.textContent = '';
        this.presetOrder.forEach(id => {
            strip.appendChild(this.buildPigmentButton(id, 'chip', true));
        });
    },

    syncPresetUI() {
        const val = el('presetSelect').value;
        [el('presetButtonGrid'), el('cleanPresetsScroll')].forEach(parent => {
            if (!parent) return;
            Array.from(parent.children).forEach(node => {
                node.classList.toggle('active', node.dataset.value === val);
            });
        });
    },

    /* ---------------- Eventos ---------------- */

    setupEventListeners() {
        el('tabSimple').addEventListener('click', () => this.switchUIMode(false));
        el('tabProfesional').addEventListener('click', () => this.switchUIMode(true));
        el('appModeRealceBtn').addEventListener('click', () => this.switchAppMode(false));
        el('appModeExtractionBtn').addEventListener('click', () => this.switchAppMode(true));
        el('presetSelect').addEventListener('change', (e) => this.applyPresetValues(e.target.value));

        // --- Manual técnico (antes no se podía ni abrir ni cerrar) ---
        // Marca "sin leer" hasta que se abre una vez: en modo Profesional hay
        // 12 algoritmos nuevos y el manual que los explica está al final de
        // la columna, fuera de la vista inicial.
        try {
            if (!localStorage.getItem('arqueostretch_manual_visto')) {
                el('toggleManualBtn').classList.add('btn--notify');
            }
        } catch (err) { /* modo privado: sin aviso, sin problema */ }

        el('toggleManualBtn').addEventListener('click', () => {
            const panel = el('manualPanel');
            const abierto = panel.classList.toggle('hidden') === false;
            el('toggleManualBtn').setAttribute('aria-expanded', String(abierto));
            el('toggleManualBtn').classList.remove('btn--notify');
            try { localStorage.setItem('arqueostretch_manual_visto', '1'); } catch (err) { /* modo privado */ }
        });
        el('closeManualBtn').addEventListener('click', () => {
            el('manualPanel').classList.add('hidden');
            el('toggleManualBtn').setAttribute('aria-expanded', 'false');
            el('toggleManualBtn').focus();
        });

        // --- Biblioteca de configuraciones (antes ninguno de estos
        //     controles tenía evento: la sección entera era decorativa) ---
        el('saveFavBtn').addEventListener('click', () => FavoritesManager.saveActive());
        el('deleteFavBtnSimple').addEventListener('click', () => FavoritesManager.deleteSelected('favSelectSimple'));
        el('deleteFavBtnPro').addEventListener('click', () => FavoritesManager.deleteSelected('favSelectPro'));

        ['favSelectSimple', 'favSelectPro'].forEach(id => {
            el(id).addEventListener('change', (e) => {
                if (!e.target.value) return;
                FavoritesManager.loadConfig(e.target.value);
                // Mantiene los dos desplegables sincronizados.
                const otro = id === 'favSelectSimple' ? el('favSelectPro') : el('favSelectSimple');
                if (otro) otro.value = e.target.value;
            });
        });

        el('exportLibraryBtn').addEventListener('click', () => FavoritesManager.exportLibrary());
        el('importLibraryInput').addEventListener('change', (e) => {
            const file = e.target.files[0];
            e.target.value = '';
            FavoritesManager.importLibrary(file);
        });

        el('importJsonInput').addEventListener('change', async (e) => {
            const file = e.target.files[0];
            e.target.value = '';
            if (!file) return;
            const version = ProcessingController.imageVersion;
            try {
                const data = JSON.parse(await file.text());
                if (version !== ProcessingController.imageVersion) return;
                const analysis = readAnalysis(data, this.sourceSize, this.currentOriginalData);
                if (analysis.annotations && this.annotations?.items.length) {
                    if (!await Dialog.confirm('¿Sustituir las anotaciones actuales?', 'Anotaciones') ||
                        version !== ProcessingController.imageVersion) return;
                }
                if (this.applyConfigObject(analysis.cfg, analysis)) {
                    if (analysis.annotations) {
                        this.annotations = analysis.annotations;
                        window.dispatchEvent(new Event('as:annotations'));
                    }
                    const status = analysis.constants
                        ? "Realce restaurado. Comprueba que usas la misma fotografía."
                        : "Parámetros cargados desde el archivo.";
                    this.updateStatus(status, "ok", { toast: true });
                }
            } catch (err) {
                this.updateStatus(err instanceof SyntaxError ? "JSON no válido." : err.message, "error", { toast: true });
            }
        });

        // --- Códigos compartibles ---
        el('btnGenerateCode').addEventListener('click', () => this.generateShareableCode());
        el('btnApplyCode').addEventListener('click', () => this.applyShareableCode());
        el('btnCopyCode').addEventListener('click', async () => {
            const field = el('shareCodeField');
            if (!field.value) { this.updateStatus("No hay ningún código que copiar.", "warn"); return; }
            try {
                await navigator.clipboard.writeText(field.value);
                this.updateStatus("Código copiado al portapapeles.", "ok", { toast: true });
            } catch (err) {
                field.select();
                this.updateStatus("Selecciona y copia el código manualmente.", "warn");
            }
        });

        // --- Carga de imágenes ---
        let pendingImport;
        const openFile = async file => {
            if (!file) return;
            pendingImport?.abort();
            const request = pendingImport = new AbortController();
            this.updateStatus("Abriendo", "busy");
            try {
                const { bitmap, telemetry, source, label, input } = await ImageLoader.processUploadedFile(
                    file, request.signal, msg => {
                        if (!request.signal.aborted) Toast.show(msg, 'info', 0);
                    });
                if (request.signal.aborted) { bitmap.close(); return; }
                el('telSize').textContent = telemetry.size;
                this.loadBitmapIntoPipeline(bitmap, source, input);
                if (label) Toast.show(label, 'ok', 4500);
            } catch (err) {
                if (!request.signal.aborted) this.updateStatus(err.message, "error");
            } finally {
                if (pendingImport === request) pendingImport = null;
            }
        };
        const handleFileUpload = e => {
            const file = e.target.files[0];
            e.target.value = '';
            return openFile(file);
        };

        el('uploadInput').addEventListener('change', handleFileUpload);
        el('uploadInputClean').addEventListener('change', handleFileUpload);

        // Si el archivo se suelta fuera del visor, evita que el navegador
        // navegue a él y abandone la app.
        const isFileDrag = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
        window.addEventListener('dragover', (e) => { if (isFileDrag(e)) e.preventDefault(); });
        window.addEventListener('drop', (e) => { if (isFileDrag(e)) e.preventDefault(); });

        // --- Arrastrar y soltar una imagen sobre el visor ---
        // Reutiliza el mismo camino que "Abrir imagen": valida, carga el
        // bitmap y lo mete en el pipeline. Funciona igual en modo normal
        // y en pantalla limpia, porque #viewerCard es el mismo elemento
        // en los dos casos.
        const dropTarget = el('viewerCard');
        let dragDepth = 0; // cuenta entradas/salidas para ignorar el "dragleave" de los hijos

        const fileFromDrag = (e) => {
            const item = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
            return ImageLoader.accepts(item) ? item : null;
        };

        dropTarget.addEventListener('dragenter', (e) => {
            if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
            e.preventDefault();
            dragDepth++;
            dropTarget.classList.add('stage--drag-over');
        });

        dropTarget.addEventListener('dragover', (e) => {
            if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
        });

        dropTarget.addEventListener('dragleave', () => {
            dragDepth = Math.max(0, dragDepth - 1);
            if (dragDepth === 0) dropTarget.classList.remove('stage--drag-over');
        });

        dropTarget.addEventListener('drop', async (e) => {
            e.preventDefault();
            dragDepth = 0;
            dropTarget.classList.remove('stage--drag-over');

            const file = fileFromDrag(e);
            if (!file) {
                this.updateStatus("Suelta un archivo de imagen (JPG, PNG…).", "warn");
                return;
            }

            await openFile(file);
        });

        el('captureBtn').addEventListener('click', async () => {
            if (pendingImport) { pendingImport.abort(); Toast.hide(); }
            const video = el('videoPreview');

            if (!CameraController.isActive) {
                const ok = await CameraController.ensure();
                if (!ok) return;
                // El botón dice lo que hace en cada momento, en vez de pedir
                // al usuario que recuerde que el primer toque no captura.
                el('captureBtnLabel').textContent = 'Capturar';
                Toast.show(document.body.classList.contains('studio')
                    ? "Elige un filtro para probar el realce en vivo (beta)."
                    : "Cámara activa. Pulsa Capturar cuando lo tengas encuadrado.", "ok", 3500);
                return;
            }

            if (video.videoWidth === 0) {
                this.updateStatus("La cámara todavía se está iniciando. Prueba otra vez en un segundo.", "warn");
                return;
            }

            const shot = document.createElement('canvas');
            shot.width = video.videoWidth;
            shot.height = video.videoHeight;
            shot.getContext('2d').drawImage(video, 0, 0);

            // La captura se congela en un PNG para tener una fuente estable
            // que exportar después a resolución completa.
            const snapBlob = await new Promise(r => shot.toBlob(r, 'image/png'));
            const bitmap = await createImageBitmap(shot);
            shot.width = shot.height = 0;

            el('telSize').textContent = snapBlob
                ? `${(snapBlob.size / (1024 * 1024)).toFixed(2)} MB`
                : '—';
            this.loadBitmapIntoPipeline(bitmap, snapBlob, { decoder: 'camera' });
        });

        // --- Sliders ---
        ['sliderBlack', 'sliderGamma', 'sliderWhite'].forEach(id => {
            el(id).addEventListener('input', () => { this.updateLevelLabels(); this.requestWebGLRender(); });
        });

        el('filterSelect').addEventListener('change', (e) => {
            this.currentAlgMode = e.target.value;
            this.updateInterfaceLabels();
            this.dispatchProcessing();
        });

        // La etiqueta se actualiza al instante; el recálculo espera a que el
        // usuario deje de arrastrar.
        el('intensitySlider').addEventListener('input', () => {
            this.updateIntensityLabel();
            this.currentConstants = null;
            this.restoredConstants = null;
            clearTimeout(this.intensityTimer);
            this.intensityTimer = setTimeout(() => this.dispatchProcessing(), 120);
            this.syncExportButton();
        });

        // --- Ver el original manteniendo pulsado ---
        let touchStartY = 0;

        const marcarComparando = (activo) => {
            ['holdViewBtn', 'cleanHoldViewBtn'].forEach(id => {
                const btn = el(id);
                if (btn) btn.classList.toggle('is-holding', activo);
            });
        };

        const startHold = (e) => {
            if (!this.currentOriginalData) return;
            if (e.type === 'touchstart') touchStartY = e.touches[0].clientY;
            document.body.classList.add('show-original');
            this.isHoldingOriginal = true;
            marcarComparando(true);
            WebGL2Pipeline.invalidateTexture();
            WebGL2Pipeline.render(this.currentOriginalData, false, { black: 0, gamma: 1.0, white: 255 });
        };

        const moveHold = (e) => {
            if (!this.isHoldingOriginal) return;
            if (e.type === 'touchmove' && Math.abs(e.touches[0].clientY - touchStartY) > 8) endHold();
        };

        const endHold = () => {
            if (!this.isHoldingOriginal) return;
            document.body.classList.remove('show-original');
            this.isHoldingOriginal = false;
            marcarComparando(false);
            WebGL2Pipeline.invalidateTexture();
            this.requestWebGLRender();
        };

        ['holdViewBtn', 'cleanHoldViewBtn'].forEach(id => {
            const btn = el(id);
            if (!btn) return;
            btn.addEventListener('contextmenu', (e) => e.preventDefault());
            btn.addEventListener('mousedown', startHold);
            btn.addEventListener('mouseup', endHold);
            btn.addEventListener('mouseleave', endHold);
            btn.addEventListener('touchstart', startHold, { passive: true });
            btn.addEventListener('touchmove', moveHold, { passive: true });
            btn.addEventListener('touchend', endHold, { passive: true });
            btn.addEventListener('touchcancel', endHold, { passive: true });
            btn.addEventListener('keydown', (e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); startHold(e); }
            });
            btn.addEventListener('keyup', (e) => {
                if (e.key === 'Enter' || e.key === ' ') endHold();
            });
            btn.addEventListener('blur', endHold);
        });

        // --- Pantalla limpia ---
        el('cleanScreenBtn').addEventListener('click', () => {
            document.body.classList.add('clean-screen');
            this.requestWebGLRender();
        });
        el('restoreScreenBtn').addEventListener('click', () => {
            document.body.classList.remove('clean-screen');
            this.requestWebGLRender();
        });

        // --- GPS ---
        el('geoAuthCheck').addEventListener('change', async (e) => {
            if (!e.target.checked) {
                ['gpsPrecisionRow', 'gpsPrivacyNote', 'metadataDisplay', 'btnCopyGPS']
                    .forEach(id => el(id).classList.add('hidden'));
                return;
            }

            const ok = await Dialog.confirm(
                "Tu ubicación se usará solo para guardarla dentro del archivo .json que exportes. " +
                "No se envía a ningún servidor: todo el procesamiento ocurre en tu dispositivo.\n\n" +
                "¿Quieres continuar?",
                "Registrar coordenadas"
            );

            if (!ok) { e.target.checked = false; return; }

            ['gpsPrecisionRow', 'gpsPrivacyNote', 'metadataDisplay', 'btnCopyGPS']
                .forEach(id => el(id).classList.remove('hidden'));

            // Las coordenadas solo viajan en el .json, así que se activa esa
            // casilla: antes se podía marcar GPS, exportar un PNG y perder el
            // dato de campo sin ningún aviso.
            if (!el('exportJsonCheck').checked) {
                el('exportJsonCheck').checked = true;
                this.updateStatus("Se ha activado también «Exportar parámetros (.json)»: las coordenadas se guardan ahí.", "warn");
            }

            GPSManager.requestLocation();
        });

        el('gpsPrecision').addEventListener('change', () => GPSManager.refreshDisplay());

        el('previewQuality').addEventListener('change', (e) => {
            this.setPreviewQuality(e.target.value);
            this.reloadPreview();
        });

        el('btnCopyGPS').addEventListener('click', async () => {
            const coords = GPSManager.getRoundedCoords();
            if (!coords) { this.updateStatus("Aún no hay coordenadas disponibles.", "warn"); return; }
            const text = `${coords.latitude}, ${coords.longitude}`;
            try {
                await navigator.clipboard.writeText(text);
                this.updateStatus("Coordenadas copiadas al portapapeles.", "ok", { toast: true });
            } catch (err) {
                this.updateStatus("No se pudieron copiar automáticamente: " + text, "warn");
            }
        });

        // --- Exportación ---
        el('saveBtn').addEventListener('click', () => ExportManager.exportDocument());
        el('cleanExportBtn').addEventListener('click', () => ExportManager.exportDocument());

        // Libera la cámara al cerrar o al pasar la app a segundo plano.
        window.addEventListener('pagehide', () => CameraController.stop());
    },

    /* ---------------- Pipeline ---------------- */

    loadBitmapIntoPipeline(bitmap, sourceBlob, input = this.sourceInfo) {
        try {
            this.loadPreview(bitmap, sourceBlob);
            this.sourceInfo = input;
        } finally {
            bitmap.close();
        }
    },

    loadPreview(bitmap, sourceBlob) {
        const srcW = bitmap.width;
        const srcH = bitmap.height;
        this.sourceSize = { width: srcW, height: srcH };
        this.sourceBlob = sourceBlob || null;

        // La previsualización se reduce a la resolución de trabajo. El
        // archivo original se conserva intacto para la exportación.
        let w = srcW, h = srcH;
        let esPrevia = false;
        const objetivo = this.PREVIEW_MAX_PIXELS;
        // La descarga siempre recorre la fuente original.

        if (w * h > objetivo) {
            const factor = Math.sqrt(objetivo / (w * h));
            w = Math.max(1, Math.floor(w * factor));
            h = Math.max(1, Math.floor(h * factor));
            esPrevia = true;
        }

        // Segundo tope, por lado y no por área: la previsualización se sube a
        // la GPU como una textura, y ninguna dimensión puede pasar del máximo
        // que admita el aparato. Una panorámica muy alargada puede tener pocos
        // megapíxeles y aun así ser demasiado ancha.
        const maxLado = WebGL2Pipeline.maxTextureSize || 4096;
        if (w > maxLado || h > maxLado) {
            const f = Math.min(maxLado / w, maxLado / h);
            w = Math.max(1, Math.floor(w * f));
            h = Math.max(1, Math.floor(h * f));
            esPrevia = true;
        }

        const previous = this.reloadingSameImage && this.currentOriginalData;
        const preservedConstants = (previous && this.restoredConstants &&
            this.restoredConstants.filter === this.getActiveFilter() && !this.intensityTimer)
            ? this.restoredConstants : null;
        const preservedRoiSource = previous ? this.restoredRoi : null;

        ProcessingController.imageVersion++;
        ProcessingController.pending = null;
        this.currentProcessedData = null;
        this.processedFilter = null;
        this.currentConstants = null;
        this.restoredConstants = null;
        this.restoredRoi = null;
        this.isHoldingOriginal = false;
        ShapeExtractor.reset();
        if (!previous) TrainingMarker.reset();
        else {
            // Pasar a 1:1 conserva las zonas de entrenamiento dibujadas a mano.
            TrainingMarker.setMode(null);
            const sx = w / previous.width, sy = h / previous.height;
            for (const regions of Object.values(TrainingMarker.regions)) {
                for (const region of regions) {
                    if (region.points) continue; // El pincel ya está en coordenadas relativas.
                    region.x = Math.min(w - 1, Math.round(region.x * sx));
                    region.y = Math.min(h - 1, Math.round(region.y * sy));
                    region.w = Math.min(w - region.x, Math.max(1, Math.round(region.w * sx)));
                    region.h = Math.min(h - region.y, Math.max(1, Math.round(region.h * sy)));
                }
            }
        }

        // Al recargar la MISMA imagen con otra resolución de trabajo, la
        // selección sigue siendo válida: solo hay que reescalar sus
        // coordenadas en ambos ejes (y desde el origen del JSON si existe,
        // para evitar deriva por redondeos sucesivos). Al cargar una imagen
        // distinta, se descarta.
        const roiPrevio = (previous && RoiSelector.roi)
            ? {
                roi: preservedRoiSource ? preservedRoiSource.roi : RoiSelector.roi,
                fromWidth: preservedRoiSource ? preservedRoiSource.previewWidth : previous.width,
                fromHeight: preservedRoiSource ? preservedRoiSource.previewHeight : previous.height,
                activa: RoiSelector.useCheck.checked
            }
            : null;

        RoiSelector.clear(true);
        ZoomController.reset();
        if (!this.reloadingSameImage) CameraController.stop();

        const glCanvas = el('canvasView');
        glCanvas.width = w;
        glCanvas.height = h;

        const viewerCard = el('viewerCard');
        viewerCard.style.aspectRatio = `${w} / ${h}`;
        viewerCard.style.height = '';
        viewerCard.style.maxHeight = '';

        this.offscreenCanvas.width = w;
        this.offscreenCanvas.height = h;
        const ctx = this.offscreenCanvas.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, w, h);

        this.currentOriginalData = ctx.getImageData(0, 0, w, h);

        const mpx = (srcW * srcH / 1000000).toFixed(1);
        el('telResolution').textContent = `${srcW} × ${srcH} (${mpx} Mpx)`;

        el('videoPreview').classList.add('hidden');
        glCanvas.classList.remove('hidden');

        WebGL2Pipeline.invalidateTexture();
        WebGL2Pipeline.render(this.currentOriginalData, false, { black: 0, gamma: 1.0, white: 255 });

        if (esPrevia && this.sourceBlob) {
            Toast.show(
                `Vista a ${w} × ${h} para ir rápido. Al exportar en PNG se usan los ${mpx} Mpx completos.`,
                "ok", 6000
            );
        } else if (esPrevia) {
            Toast.show(`Vista reducida a ${w} × ${h}.`, "warn", 6000);
        } else {
            Toast.hide();
        }

        if (roiPrevio) {
            this.restoredRoi = preservedRoiSource;
            RoiSelector.restoreScaled(
                roiPrevio.roi,
                roiPrevio.fromWidth,
                roiPrevio.fromHeight,
                roiPrevio.activa,
                w, h
            );
        }

        if (previous) TrainingMarker.redraw();
        this.updatePreviewReadout(w, h);
        if (!this.reloadingSameImage) this.annotations = { version: 1, width: srcW, height: srcH, items: [] };
        window.dispatchEvent(new Event('as:photo'));

        if (!this.isLabMode && !this.reloadingSameImage) this.applyPresetValues();
        else this.dispatchProcessing(preservedConstants);
    },

    updatePreviewReadout(w, h) {
        const src = this.sourceSize;
        el('previewInfo').classList.toggle('hidden', !src || !w || !h);
        if (!src || !w || !h) return;
        // El límite del dispositivo puede reducir incluso la opción Original.
        const fullSize = w === src.width && h === src.height;
        const labels = {
            baja: 'Rápida', equilibrada: 'Equilibrada', alta: 'Alta', maxima: 'Alta ampliada',
            native: fullSize ? 'Original' : 'Reducida'
        };
        const quality = this.getPreviewQuality();
        this.lastPreviewQuality = quality;
        el('quickQuality').disabled = !this.sourceBlob;
        el('quickQuality').value = quality;
        el('previewInfo').classList.toggle('full-size', fullSize && quality === 'native');
        el('telQuality').textContent = labels[quality];
        el('previewActual').textContent = `${w} × ${h}`;
    },

    /**
     * Vuelve a preparar la imagen actual con otra resolución de trabajo.
     * Se decodifica otra vez desde el archivo original, que es justo lo que
     * se conserva para poder exportar a resolución completa.
     */
    async reloadPreview() {
        const source = this.sourceBlob;
        if (!source) {
            if (!this.currentOriginalData) this.updatePreviewReadout(0, 0);
            return;
        }
        const revision = this.previewRevision = (this.previewRevision || 0) + 1;
        this.updateStatus("Cambiando la resolución de trabajo", "busy");
        try {
            const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
            if (source !== this.sourceBlob || revision !== this.previewRevision) { bitmap.close(); return; }
            this.reloadingSameImage = true;
            this.loadBitmapIntoPipeline(bitmap, source);
        } catch (err) {
            if (source !== this.sourceBlob || revision !== this.previewRevision) return;
            el('previewQuality').value = el('quickQuality').value = this.lastPreviewQuality;
            this.setPreviewQuality(this.lastPreviewQuality);
            this.updateStatus("No se pudo volver a abrir la imagen con la nueva resolución.", "error");
        } finally {
            this.reloadingSameImage = false;
        }
    },

    dispatchProcessing(constants = null) {
        clearTimeout(this.intensityTimer);
        this.intensityTimer = null;
        const filterValue = this.getActiveFilter();
        const keepRestored = !!(constants && constants.filter === filterValue &&
            filterValue !== 'dog' && filterValue !== 'unsharp_mask');
        this.restoredConstants = keepRestored ? constants : null;
        if (!this.currentOriginalData) return;
        const targetStd = percentToValue(el('intensitySlider').value, filterValue);
        window.dispatchEvent(new Event('as:filter'));
        ProcessingController.dispatch(
            this.currentOriginalData,
            filterValue,
            targetStd,
            RoiSelector.getActiveRoi(),
            keepRestored ? constants : null
        );
        this.syncExportButton();
    },

    getRenderParams() {
        const filterValue = this.getActiveFilter();
        const targetStd = percentToValue(el('intensitySlider').value, filterValue);
        return {
            structural: filterValue === 'dog' || filterValue === 'unsharp_mask',
            levels: {
                black: parseFloat(el('sliderBlack').value),
                gamma: parseFloat(el('sliderGamma').value) / 100.0,
                white: parseFloat(el('sliderWhite').value)
            },
            filterAmount: structuralAmount(filterValue, targetStd)
        };
    },

    requestWebGLRender() {
        if (!this.currentProcessedData || this.isHoldingOriginal) return;
        const p = this.getRenderParams();
        WebGL2Pipeline.render(this.currentProcessedData, p.structural, p.levels);
        HistogramController.schedule();
    },

    // Dibuja el resultado procesado ignorando el estado de "ver original".
    // Lo usa la exportación para no depender de qué se esté mostrando.
    renderProcessedToCanvas() {
        if (!this.currentProcessedData) return;
        const p = this.getRenderParams();
        WebGL2Pipeline.invalidateTexture();
        WebGL2Pipeline.render(this.currentProcessedData, p.structural, p.levels);
    },

    updateLevelLabels() {
        el('valBlack').textContent = el('sliderBlack').value;
        el('valGamma').textContent = (el('sliderGamma').value / 100.0).toFixed(2);
        el('valWhite').textContent = el('sliderWhite').value;
        ['sliderBlack', 'sliderGamma', 'sliderWhite'].forEach(paintRange);
        this.updateIntensityLabel();
        window.dispatchEvent(new Event('as:levels'));
    },

    processingPending() {
        return !!this.intensityTimer || this.processedFilter !== this.getActiveFilter();
    },

    syncExportButton() {
        const button = el('saveBtn');
        if (!button || !this.currentOriginalData) return;
        const waiting = this.processingPending();
        button.disabled = waiting || ExportManager.exporting;
        if (button.hasAttribute('aria-busy') !== waiting) {
            if (waiting) button.setAttribute('aria-busy', 'true');
            else button.removeAttribute('aria-busy');
            button.lastChild.textContent = waiting ? 'Calculando…' : 'Exportar';
        }
    },

    // Los errores y avisos también se muestran en pantalla limpia.
    updateStatus(msg, kind, opts) {
        this.syncExportButton();
        const node = el('telStatus');
        if (node) {
            node.textContent = msg;
            node.title = msg;
        }

        // El color lo decide el CSS a partir del atributo, no un estilo en
        // línea: así el punto indicador y el texto van siempre a juego.
        const readout = el('readout');
        if (readout) readout.dataset.kind = kind || 'ok';

        const debeAvisar = (opts && opts.toast) || kind === 'error' || kind === 'warn';
        if (debeAvisar) {
            Toast.show(msg, kind === 'busy' ? 'info' : kind, kind === 'error' ? 8000 : 5000);
        }
    }
};
