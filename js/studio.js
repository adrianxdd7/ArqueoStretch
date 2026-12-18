import { el } from './dom.js';
import { UIController as ui } from './ui-controller.js';
import { RoiSelector as roi } from './roi-selector.js';
import { TrainingMarker as training } from './training-marker.js';
import { ZoomController as zoom } from './zoom-controller.js';
import { CameraController as camera } from './camera-controller.js';
import { Toast } from './toast.js';
import { initProofs, scheduleProofs, followActive } from './proofs.js';

const body = document.body;
const desktop = matchMedia('(min-width: 861px) and (hover: hover) and (pointer: fine)');
let split = .5, lensX = .5, lensY = .5, returnFocus;
const pressed = (button, value) => button.setAttribute('aria-pressed', String(value));

export function initStudio() {
    // Mover los controles conserva sus eventos y una única fuente de datos.
    body.classList.remove('clean-screen');
    body.classList.add('studio');
    ui.switchUIMode(true);
    Toast.hide();
    body.append(el('studioTemplate').content.cloneNode(true));
    el('mainContainer').hidden = true;
    el('scene').prepend(el('viewerCard'));
    ui.offscreenCanvas.id = 'originalPhoto';
    el('canvasView').before(ui.offscreenCanvas);
    const comparison = document.createElement('div');
    comparison.id = 'comparison';
    el('viewerCard').append(comparison);
    el('zoomSlot').append(document.querySelector('.stage__zoom'));
    el('actions').prepend(el('holdViewBtn'));
    el('holdViewBtn').lastChild.textContent = 'Original';
    el('holdViewBtn').title = 'Mantén pulsado para ver el original';
    el('sources').append(el('uploadLabel'), el('captureBtn'));
    el('uploadLabel').querySelector('svg').nextSibling.textContent = ' Abrir';
    el('uploadLabel').title = 'Abrir fotografía';
    el('captureBtn').title = 'Usar la cámara';
    el('captureBtn').setAttribute('aria-label', 'Usar la cámara');
    el('uploadInput').setAttribute('aria-label', 'Abrir fotografía');
    el('traceSlot').append(el('shapeExtractCard'));
    el('power').append(el('intensitySlider').closest('.slider-block'));
    el('downloadSlot').append(el('exportZone'));
    el('adjustments').append(el('proCardProcessing'), el('histogramUI'), el('previewPanel'),
        el('configLibraryCard'), el('toggleManualBtn').closest('.panel'), el('readout'));
    // Los mensajes de error deben seguir siendo visibles con un panel abierto.
    el('studio').append(el('viewerToast'));
    initProofs();
    setupAppearance();
    setupPanels();
    setupInspection();
    setupCamera();
    // En móvil el gesto de pellizco permite ampliar sin abrir el panel.
    // Dos toques restablecen el encuadre sin cambiar el filtro.
    let lastTap = 0;
    el('viewerCard').addEventListener('pointerup', e => {
        if (e.pointerType !== 'touch' || roi.drawMode || training.mode ||
            zoom.isPinching || e.target.closest('button,select')) return;
        if (e.timeStamp - lastTap < 300 && lastTap) {
            if (zoom.scale > 1) zoom.reset();
            else zoom.zoomAtPoint(2, e.clientX, e.clientY);
            lastTap = 0;
        } else lastTap = e.timeStamp;
    });
    for (const button of el('views').children) button.onclick = () => setView(button.dataset.view);
    for (const button of el('countButtons').children) button.onclick = () => setCount(button.dataset.count);
    setCount('2');
    setView('edit');
    window.addEventListener('as:photo', () => {
        body.classList.add('has-photo');
        body.classList.remove('show-original');
        if (!ui.reloadingSameImage) setView('edit');
        closePanel();
        renderCamera();
    });
    window.addEventListener('as:filter', () => {
        el('region').disabled = ['dog', 'unsharp_mask'].includes(ui.getActiveFilter());
        pressed(el('region'), !!roi.getActiveRoi() || roi.drawMode);
        el('region').lastChild.textContent = roi.getActiveRoi() ? 'Quitar zona' : 'Zona de cálculo';
    });
    new ResizeObserver(() => {
        zoom.clampTranslate();
        zoom.applyTransform();
        const img = ui.currentOriginalData;
        if (img) {
            roi.redrawOverlay(img.width, img.height);
            training.redraw();
        }
    }).observe(el('viewerCard'));
    window.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || document.querySelector('.dialog')) return;
        if (!el('sheet').hidden) closePanel();
        else if (camera.isActive) el('stopCamera').click();
        else if (body.classList.contains('focused')) body.classList.remove('focused');
        else if (roi.drawMode) roi.toggleDrawMode();
        else if (training.mode) training.setMode(null);
        else setInspect('');
    });
}

function setView(view) {
    closePanel();
    setInspect('');
    if (roi.drawMode) roi.toggleDrawMode();
    training.setMode(null);
    const wasCompare = body.dataset.view === 'compare';
    body.dataset.view = view;
    ui.switchAppMode(view === 'trace');
    for (const btn of el('views').children) pressed(btn, btn.dataset.view === view);
    if (view === 'compare' && !wasCompare) followActive();
    if (wasCompare !== (view === 'compare')) zoom.reset();
    scheduleProofs();
}

function setCount(count) {
    el('comparison').dataset.count = count;
    for (const btn of el('countButtons').children) pressed(btn, btn.dataset.count === count);
    scheduleProofs();
}

function setupCamera() {
    el('openPhoto').title = 'También puedes arrastrar una imagen al visor';
    el('openPhoto').onclick = () => el('uploadInput').click();
    el('takePhoto').onclick = el('snap').onclick = () => el('captureBtn').click();
    new MutationObserver(renderCamera).observe(el('videoPreview'), { attributes: true, attributeFilter: ['class'] });
    el('stopCamera').onclick = () => {
        camera.stop();
        if (ui.currentOriginalData) {
            el('canvasView').classList.remove('hidden');
            ui.requestWebGLRender();
        }
        Toast.hide();
        renderCamera();
    };
    window.addEventListener('pagehide', () => { if (camera.isActive) el('stopCamera').click(); });
}

function renderCamera() {
    body.classList.toggle('camera-on', camera.isActive);
    if (camera.isActive) {
        setView('edit');
        zoom.reset();
    }
}

function openPanel(id, title) {
    if (!el('sheet').hidden) closePanel();
    returnFocus = document.activeElement;
    for (const panel of document.querySelectorAll('.sheet-content > div')) panel.hidden = panel.id !== id;
    el('sheetTitle').textContent = title;
    el('sheet').hidden = el('shade').hidden = false;
    document.querySelector('.sheet-content').scrollTop = 0;
    for (const item of document.querySelectorAll('.studio-top, .workspace')) item.inert = true;
    el('closeSheet').focus();
}

function closePanel() {
    if (el('sheet').hidden) return;
    el('sheet').hidden = el('shade').hidden = true;
    for (const item of document.querySelectorAll('.studio-top, .workspace')) item.inert = false;
    returnFocus?.focus({ preventScroll: true });
}

function setupPanels() {
    el('customize').onclick = () => openPanel('appearance', 'Personalizar');
    el('adjust').onclick = el('panelAdjust').onclick = () => openPanel('adjustments', 'Ajustes de realce');
    el('download').onclick = () => openPanel('downloadSlot', 'Exportar realce');
    el('shade').onclick = el('closeSheet').onclick = closePanel;
    el('roiSelectModeBtn').addEventListener('click', () => {
        closePanel();
        setInspect('');
        pressed(el('region'), roi.drawMode);
    });
    el('region').onclick = () => {
        if (roi.getActiveRoi() && !roi.drawMode) roi.clear();
        else el('roiSelectModeBtn').click();
    };
    el('focusMode').onclick = () => body.classList.add('focused');
    el('leaveFocus').onclick = () => body.classList.remove('focused');
    el('classic').onclick = e => {
        e.preventDefault();
        location.hash = 'clasica';
        location.reload();
    };
}

function setupAppearance() {
    const key = 'arqueostretch_appearance';
    const apply = () => {
        const { side, size, names, opaque } = {
            side: el('side').value, size: el('size').value,
            names: el('names').checked, opaque: el('opaque').checked
        };
        body.dataset.side = side;
        body.dataset.size = size;
        body.classList.toggle('brief', !names);
        body.classList.toggle('opaque', opaque);
        try { localStorage.setItem(key, JSON.stringify({ side, size, names, opaque })); } catch {}
    };
    function restore(prefs = {}) {
        el('side').value = ['left', 'bottom'].includes(prefs.side) ? prefs.side : 'right';
        el('size').value = prefs.size === 'large' ? 'large' : 'standard';
        el('names').checked = prefs.names !== false;
        el('opaque').checked = !!prefs.opaque;
        apply();
    }
    try { restore(JSON.parse(localStorage.getItem(key)) || {}); } catch { restore(); }
    el('appearance').onchange = apply;
    el('resetLook').onclick = () => restore();
}

function setInspect(mode) {
    body.dataset.inspect = mode;
    pressed(el('divide'), mode === 'split');
    pressed(el('loupe'), mode === 'lens');
    updateClip();
}

function updateClip() {
    const { width, height } = el('viewerCard').getBoundingClientRect();
    const mode = body.dataset.inspect;
    const canvas = el('canvasView');
    const x = (n => (n * width - zoom.translateX) / zoom.scale);
    if (mode === 'lens') {
        const radius = Math.min(175, width * .23, height * .28);
        const y = (lensY * height - zoom.translateY) / zoom.scale;
        canvas.style.clipPath = `circle(${radius / zoom.scale}px at ${x(lensX)}px ${y}px)`;
        Object.assign(el('lens').style, {
            left: lensX * 100 + '%', top: lensY * 100 + '%', width: radius * 2 + 'px', height: radius * 2 + 'px'
        });
    } else if (mode === 'split') {
        canvas.style.clipPath = `inset(0 0 0 ${x(split)}px)`;
        el('divider').style.left = split * 100 + '%';
        el('divider').setAttribute('aria-valuenow', Math.round(split * 100));
    } else canvas.style.clipPath = '';
}

function setupInspection() {
    window.addEventListener('as:zoom', updateClip);
    for (const [id, mode] of [['divide','split'], ['loupe','lens']]) {
        el(id).onclick = () => {
            if (roi.drawMode) roi.toggleDrawMode();
            setInspect(body.dataset.inspect === mode ? '' : mode);
        };
    }
    desktop.addEventListener('change', () => {
        if (!desktop.matches && body.dataset.inspect === 'lens') setInspect('');
    });
    el('viewerCard').addEventListener('pointermove', e => {
        if (body.dataset.inspect !== 'lens') return;
        const rect = el('viewerCard').getBoundingClientRect();
        lensX = (e.clientX - rect.left) / rect.width;
        lensY = (e.clientY - rect.top) / rect.height;
        updateClip();
    });
    const handle = el('divider');
    const move = e => {
        if (!handle.hasPointerCapture(e.pointerId)) return;
        const box = el('viewerCard').getBoundingClientRect();
        split = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
        updateClip();
    };
    handle.onpointerdown = e => { handle.setPointerCapture(e.pointerId); move(e); };
    handle.onpointermove = move;
    handle.onkeydown = e => {
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        split = Math.max(0, Math.min(1, split + (e.key === 'ArrowRight' ? .05 : -.05)));
        updateClip();
    };
}
