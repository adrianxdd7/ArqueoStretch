import { el } from './dom.js';
import { UIController as ui } from './ui-controller.js';
import { RoiSelector as roi } from './roi-selector.js';
import { ExportManager as files } from './export-manager.js';
import { t } from './language.js';
import { MAX_LABEL, MAX_MARKS, drawLayer, measure, photoBox, sourcePoint, svgFile } from './annotation-layer.js';

const names = { point: 'Punto', zone: 'Zona', distance: 'Medir' };

export function initAnnotations(prepare) {
    const button = el('annotationBtn'), pad = el('annotationPad'), svg = el('annotationLayer');
    const dialog = el('notesDialog'), list = el('notesList'), status = el('notesStatus');
    const visible = el('notesVisible'), include = el('includeNotes');
    const canvas = el('canvasView'), inner = el('viewportInner');
    let mode, draft, pointer, cursor, removed;
    let lastWidth = 0;
    const frame = () => photoBox(canvas.getBoundingClientRect(), canvas);

    function paint(zoomOnly = false) {
        const layer = ui.annotations;
        if (!layer || !visible.checked || (!layer.items.length && !draft)) {
            svg.replaceChildren();
            lastWidth = 0;
            return;
        }
        const rect = inner.getBoundingClientRect();
        const box = frame();
        if (!box.width || !box.height) return;
        // La capa ya está en el contenedor transformado de la foto.
        Object.assign(svg.style, {
            left: 100 * (box.left - rect.left) / rect.width + '%',
            top: 100 * (box.top - rect.top) / rect.height + '%',
            width: 100 * box.width / rect.width + '%',
            height: 100 * box.height / rect.height + '%'
        });
        if (zoomOnly === true && lastWidth === box.width) return;
        lastWidth = box.width;
        drawLayer(svg, layer, layer.width / box.width, draft);
    }

    function refresh() {
        const { items } = ui.annotations;
        el('annotationCount').textContent = mode ? '×' : items.length || '';
        button.setAttribute('aria-label', mode ? 'Cancelar' : 'Anotaciones');
        button.title = mode ? 'Cancelar' : 'Anotaciones';
        el('includeNotesRow').classList.toggle('hidden', !items.length);
        if (!items.length) include.checked = false;
        el('notesContent').hidden = !items.length && !removed;
        el('notesUndo').disabled = !removed;
        for (const id of ['notesJson','notesSvg','notesComposite']) el(id).disabled = !items.length;
        paint();
    }

    function populate() {
        refresh();
        list.replaceChildren();
        ui.annotations.items.forEach((mark, i) => {
            const row = document.createElement('li');
            const title = document.createElement('label');
            const input = document.createElement('input');
            input.id = title.htmlFor = 'mark-' + i;
            title.textContent = (i + 1) + ' · ' + (mark.type === 'distance' ? measure(mark) : t(names[mark.type]));
            input.className = 'input';
            input.placeholder = 'Observación';
            input.maxLength = MAX_LABEL;
            input.value = mark.label;
            input.oninput = () => {
                mark.label = input.value.replace(/[\x00-\x1f\ufffe\uffff]/g, ' ');
                paint();
                status.textContent = '';
            };
            const remove = document.createElement('button');
            remove.className = 'btn btn--sm';
            remove.type = 'button';
            remove.textContent = 'Eliminar';
            remove.onclick = () => {
                removed = { mark, i };
                ui.annotations.items.splice(i, 1);
                status.textContent = '';
                populate();
                el('notesUndo').focus();
            };
            row.append(title, input, remove);
            list.append(row);
        });
    }

    function open() {
        populate();
        status.textContent = '';
        dialog.showModal();
    }

    function cancel() {
        mode = draft = pointer = cursor = null;
        pad.classList.add('hidden');
        if (ui.annotations) refresh();
    }

    function begin(type) {
        if (ui.annotations.items.length >= MAX_MARKS) {
            status.textContent = 'Máximo de 500 anotaciones.';
            return;
        }
        dialog.close();
        mode = type;
        visible.checked = true;
        pad.classList.remove('hidden');
        pad.focus({ preventScroll: true });
        refresh();
    }

    function start(p) {
        draft = { type: mode, label: '', a: p };
        if (mode !== 'point') draft.b = p;
        paint();
    }

    function move(p) {
        if (mode === 'point') draft.a = p;
        else draft.b = p;
        paint();
    }

    function finish(p) {
        move(p);
        const { a, b } = draft;
        if (b && ((a.x === b.x && a.y === b.y) || (mode === 'zone' && (a.x === b.x || a.y === b.y)))) {
            draft = null;
            paint();
            return;
        }
        ui.annotations.items.push(draft);
        cancel();
        open();
        list.lastElementChild.querySelector('input').focus();
    }

    // Los eventos táctiles y de ratón de la selección y el zoom se
    // suspenden solo dentro de la superficie de dibujo.
    for (const target of [pad, button]) {
        for (const event of ['mousedown', 'touchstart', 'touchmove', 'touchend', 'pointerup', 'wheel']) {
            target.addEventListener(event, e => e.stopPropagation());
        }
    }
    // Al levantar el dedo se abre el editor bajo el punto marcado. Evitar
    // que el clic de compatibilidad active el botón que acaba de aparecer.
    pad.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    pad.onpointerdown = e => {
        if (!mode || e.button !== 0 || !e.isPrimary || pointer != null) return;
        const p = sourcePoint(e.clientX, e.clientY, frame(), ui.annotations);
        if (!p) return;
        e.preventDefault();
        pointer = e.pointerId;
        pad.setPointerCapture(pointer);
        start(p);
    };
    pad.onpointermove = e => {
        if (e.pointerId === pointer) {
            const p = sourcePoint(e.clientX, e.clientY, frame(), ui.annotations, true);
            if (p) move(p);
        }
    };
    pad.onpointerup = e => {
        if (e.pointerId !== pointer) return;
        pointer = null;
        const p = sourcePoint(e.clientX, e.clientY, frame(), ui.annotations, true);
        if (p) finish(p);
        else cancel();
    };
    pad.onlostpointercapture = e => { if (pointer === e.pointerId) cancel(); };
    pad.onkeydown = e => {
        if (!mode || pointer != null) return;
        const { width, height } = ui.annotations;
        const step = e.shiftKey ? 10 : 1;
        const arrows = { ArrowLeft: [-step,0], ArrowRight: [step,0], ArrowUp: [0,-step], ArrowDown: [0,step] };
        if (e.key !== 'Enter' && !Object.hasOwn(arrows, e.key)) return;
        e.preventDefault();
        if (!cursor) cursor = { x: width / 2, y: height / 2 };
        if (e.key === 'Enter') {
            if (mode !== 'point' && draft?.type === mode) finish(cursor);
            else { start(cursor); if (mode === 'point') finish(cursor); }
            return;
        }
        const [dx,dy] = arrows[e.key];
        cursor = { x: Math.max(0, Math.min(width, cursor.x + dx)), y: Math.max(0, Math.min(height, cursor.y + dy)) };
        if (draft?.type === mode) move(cursor);
        else { draft = { type: 'point', a: cursor, label: '' }; paint(); }
    };

    button.onclick = () => {
        if (mode) { cancel(); return; }
        if (roi.drawMode) roi.toggleDrawMode();
        prepare();
        open();
    };
    el('notesClose').onclick = () => dialog.close();
    for (const tool of el('notesTools').children) tool.onclick = () => begin(tool.dataset.mark);
    el('notesUndo').onclick = () => {
        ui.annotations.items.splice(removed.i, 0, removed.mark);
        removed = null;
        populate();
    };
    visible.onchange = paint;
    include.onchange = () => { if (include.checked) el('exportJsonCheck').checked = true; };

    async function save(kind) {
        if (files.exporting) { status.textContent = 'Ya hay una exportación en marcha.'; return; }
        if (kind !== 'svg' && ui.processingPending()) {
            status.textContent = 'Espera a que termine el cálculo antes de exportar.';
            return;
        }
        const layer = ui.annotations;
        files.exporting = true;
        ui.syncExportButton();
        status.textContent = 'Calculando…';
        try {
            const name = files.getFileName(kind === 'json' ? 'json' : kind === 'svg' ? 'notes.svg' : 'annotated.svg');
            if (kind === 'json') {
                files.downloadBlob(files.buildParameters(null, true), name);
            } else {
                const snapshot = structuredClone(layer);
                const photo = kind === 'composite' ? await files.renderBlob('processed') : null;
                files.downloadBlob(await svgFile(snapshot, photo), name);
            }
            status.textContent = 'Exportado';
        } catch {
            status.textContent = 'No se pudieron exportar las anotaciones.';
            ui.updateStatus(status.textContent, 'error');
        } finally {
            files.exporting = false;
            ui.syncExportButton();
        }
    }
    el('notesJson').onclick = () => save('json');
    el('notesSvg').onclick = () => save('svg');
    el('notesComposite').onclick = () => save('composite');

    function reset() {
        dialog.close();
        list.replaceChildren();
        removed = null;
        include.checked = false;
        visible.checked = true;
        button.classList.remove('hidden');
        cancel();
    }
    window.addEventListener('as:photo', () => ui.reloadingSameImage ? cancel() : reset());
    window.addEventListener('as:annotations', reset);
    window.addEventListener('as:zoom', () => paint(true));
    window.addEventListener('keydown', e => {
        if (mode && e.key === 'Escape') {
            e.stopImmediatePropagation();
            cancel();
            button.focus();
        }
    }, true);
    document.addEventListener('pointerdown', e => {
        if (mode && !pad.contains(e.target) && !button.contains(e.target)) cancel();
    }, true);
    window.addEventListener('hashchange', cancel);
    window.addEventListener('as:roi', cancel);
}
