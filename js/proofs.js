import { UIController as ui } from './ui-controller.js';
import { RoiSelector } from './roi-selector.js';
import { ZoomController as zoom } from './zoom-controller.js';
import { ProcessingController } from './processing-controller.js';
import { el } from './dom.js';

// El orden prioriza los filtros más usados. Las miniaturas comparten
// intensidad, niveles y selección con el visor, con muestreo reducido.
export const labels = {
    yre: ['YRE', 'Rojo tenue'], ybr: ['YBR', 'Rojos'], yds: ['YDS', 'Amarillos'],
    ybk: ['YBK', 'Carbón'], lab: ['LAB', 'Sombras'], crgb: ['CRGB', 'Contraste'],
    lds: ['LDS', 'Ocre'], lre: ['LRE', 'Rojo lavado'], pca_rgb: ['RGB', 'PCA'],
    yuv_stretch: ['YCbCr', 'PCA'], dog: ['DoG', 'Grabados'], unsharp_mask: ['Enfoque', 'Textura']
};

let timer, worker, request = 0, lastKey, cachedVersion, cachedSettings;
const buttons = new Map();
const choices = ['original', 'yre', 'ybr', 'lab'];

export function initProofs() {
    for (const [key, [title, subtitle]] of Object.entries(labels)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.innerHTML = '<canvas></canvas><b></b><small></small>';
        button.querySelector('b').textContent = title;
        button.querySelector('small').textContent = subtitle;
        button.title = title + ' · ' + subtitle;
        button.dataset.filter = key;
        button.onclick = () => {
            el('filterSelect').value = key;
            el('filterSelect').dispatchEvent(new Event('change'));
        };
        el('proofs').append(button);
        buttons.set(key, button);
    }
    for (const [index, value] of choices.entries()) {
        const cell = document.createElement('div');
        cell.className = 'proof-cell';
        const select = document.createElement('select');
        select.setAttribute('aria-label', 'Imagen ' + (index + 1));
        select.add(new Option('Original', 'original'));
        for (const [key, [title]] of Object.entries(labels)) select.add(new Option(title, key));
        select.value = value;
        const use = document.createElement('button');
        use.type = 'button';
        use.className = 'use-proof';
        use.textContent = 'Usar';
        use.hidden = value === 'original';
        use.onclick = () => {
            document.querySelector('#views [data-view="edit"]').click();
            buttons.get(select.value).click();
        };
        select.onchange = () => {
            use.hidden = select.value === 'original';
            choices[index] = select.value;
            scheduleProofs();
        };
        for (const event of ['mousedown', 'touchstart', 'wheel']) {
            select.addEventListener(event, e => e.stopPropagation());
            use.addEventListener(event, e => e.stopPropagation());
        }
        cell.append(document.createElement('canvas'), select, use);
        el('comparison').append(cell);
    }
    window.addEventListener('as:zoom', syncZoom);
    for (const event of ['as:filter', 'as:levels']) window.addEventListener(event, scheduleProofs);
    for (const id of ['sliderBlack', 'sliderGamma', 'sliderWhite', 'intensitySlider']) {
        el(id).addEventListener('input', scheduleProofs);
    }
}

export function syncZoom() {
    const { width, height } = el('viewerCard').getBoundingClientRect();
    if (!width || !height) return;
    el('comparison').style.setProperty('--linked',
        `translate(${100 * zoom.translateX / width}%, ${100 * zoom.translateY / height}%) scale(${zoom.scale})`);
}

export function followActive() {
    choices[1] = ui.getActiveFilter();
    const cells = el('comparison').children;
    cells[1].querySelector('select').value = choices[1];
    cells[1].querySelector('.use-proof').hidden = false;
    // Evita duplicar el filtro activo al entrar por primera vez en la cuadrícula.
    const distinct = new Set(choices.slice(0, 2));
    for (let i = 2; i < choices.length; i++) {
        if (distinct.has(choices[i])) {
            choices[i] = Object.keys(labels).find(key => !distinct.has(key));
            cells[i].querySelector('select').value = choices[i];
            cells[i].querySelector('.use-proof').hidden = false;
        }
        distinct.add(choices[i]);
    }
}

export function scheduleProofs() {
    if (!document.body.classList.contains('studio')) return;
    const key = ui.getActiveFilter();
    for (const [id, button] of buttons) button.setAttribute('aria-pressed', String(id === key));
    if (key !== lastKey) {
        const button = buttons.get(key);
        if (button) button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        lastKey = key;
    }
    el('activeCode').textContent = labels[key]?.[0] || key;
    // Cambiar de filtro no invalida toda la tira. Solo recalcular si
    // cambian la foto, los niveles, la selección o la intensidad.
    const settings = JSON.stringify([ui.getActiveConfig().percent, ui.getRenderParams().levels,
        RoiSelector.getActiveRoi()]);
    if (ProcessingController.imageVersion !== cachedVersion) {
        cachedVersion = ProcessingController.imageVersion;
        cachedSettings = null;
        for (const canvas of document.querySelectorAll('#comparison canvas, #proofs canvas')) {
            canvas.width = canvas.height = 1;
        }
    }
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
    const ticket = ++request;
    if (!ui.currentOriginalData || ui.isExtractionMode) return;
    const comparing = document.body.dataset.view === 'compare';
    const target = el(comparing ? 'comparison' : 'proofs');
    if (!comparing && settings === cachedSettings) {
        target.removeAttribute('aria-busy');
        return;
    }
    if (!comparing) cachedSettings = null;
    target.setAttribute('aria-busy', 'true');
    timer = setTimeout(() => render(target, comparing, ticket, settings), 155);
}

function render(target, comparing, ticket, settings) {
    const original = ui.offscreenCanvas;
    const limit = comparing ? (matchMedia('(pointer: fine)').matches ? 2560 : 820) : 292;
    const scale = Math.min(1, limit / Math.max(original.width, original.height));
    const canvas = document.createElement('canvas');
    const w = canvas.width = Math.max(1, Math.round(original.width * scale));
    const h = canvas.height = Math.max(1, Math.round(original.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(original, 0, 0, w, h);
    const image = ctx.getImageData(0, 0, w, h);
    canvas.width = canvas.height = 0;
    const region = RoiSelector.getActiveRoi();
    const roi = region && { x: region.x * w / original.width, y: region.y * h / original.height,
        w: region.w * w / original.width, h: region.h * h / original.height };
    const count = el('comparison').dataset.count === '4' ? 4 : 2;
    const filters = comparing ? [...new Set(choices.slice(0, count))] : [...buttons.keys()];
    let remaining = filters.length, failed = false;
    const finish = () => {
        worker?.terminate();
        worker = null;
        target.removeAttribute('aria-busy');
    };
    worker = new Worker('worker/proofs.js?isolated=1', { type: 'module' });
    worker.onerror = () => {
        if (ticket !== request) return;
        finish();
        ui.updateStatus('No se pudieron cargar las vistas previas.', 'error');
    };
    worker.onmessage = ({ data }) => {
        if (data.request !== request) return;
        const cells = comparing
            ? Array.from(target.children).filter((_, i) => choices[i] === data.filter)
            : [buttons.get(data.filter)];
        for (const cell of cells) {
            const dest = cell.querySelector('canvas');
            dest.width = w;
            dest.height = h;
            if (data.image) dest.getContext('2d').putImageData(data.image, 0, 0);
            else {
                failed = true;
                ui.updateStatus('No se pudo calcular la vista de ' + data.filter, 'warn');
            }
        }
        if (--remaining === 0) {
            if (!comparing && !failed) cachedSettings = settings;
            finish();
        }
    };
    worker.postMessage({ request: ticket, image, filters, roi, scale,
        percent: ui.getActiveConfig().percent, levels: ui.getRenderParams().levels,
        constants: ui.currentConstants || ui.restoredConstants }, [image.data.buffer]);
}
