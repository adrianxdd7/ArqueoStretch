import { el } from './dom.js';
import { UIController as ui } from './ui-controller.js';
import { ZoomController as zoom } from './zoom-controller.js';
import { RoiSelector as roi } from './roi-selector.js';
import { CameraController as camera } from './camera-controller.js';
import { labels } from './proofs.js';

const body = document.body;

// Los dos diseños usan los mismos nodos y el mismo motor. Guardar un ancla
// para cada control permite cambiar de diseño sin volver a cargar la foto.
export function mountControls(setView, closePanel) {
    const moves = [];
    function place(container, ...nodes) {
        const target = el(container);
        for (const node of nodes) {
            const anchor = document.createComment('posición clásica');
            node.before(anchor);
            moves.push({ node, anchor, target });
            target.append(node);
        }
    }
    place('scene', el('viewerCard'));
    place('zoomSlot', document.querySelector('.stage__zoom'));
    place('actions', el('holdViewBtn'));
    place('sources', el('uploadLabel'), el('captureBtn'));
    place('traceSlot', el('shapeExtractCard'));
    place('power', el('intensitySlider').closest('.slider-block'));
    place('downloadSlot', el('exportZone'));
    place('adjustments', el('proCardProcessing'), el('histogramUI'), el('previewPanel'),
        el('configLibraryCard'));
    place('viewerInfo', el('readout'));
    place('referenceSlot', el('manualPanel'));
    place('studio', el('viewerToast'));
    const arrange = () => {
        el('scene').prepend(el('viewerCard'));
        el('actions').prepend(el('holdViewBtn'));
    };
    arrange();

    function switchLayout(modern) {
        if (modern === body.classList.contains('studio')) return;
        closePanel();
        if (camera.isActive) el('stopCamera').click();
        if (!modern) setView('edit');
        body.classList.remove('clean-screen', 'focused', 'docked');
        body.classList.toggle('studio', modern);
        for (const { node, target, anchor } of moves) {
            if (modern) target.append(node);
            else anchor.after(node);
        }
        el('manualPanel').classList.add('hidden');
        el('toggleManualBtn').setAttribute('aria-expanded', 'false');
        el('mainContainer').hidden = modern;
        el('studio').hidden = !modern;
        el('holdViewBtn').lastChild.textContent = modern ? 'Original' : 'Mantén pulsado para ver el original';
        if (modern) {
            arrange();
            body.classList.toggle('has-photo', !!ui.currentOriginalData);
            ui.switchUIMode(true);
            setView('edit');
        } else {
            delete body.dataset.view;
            ui.switchAppMode(false);
        }
        zoom.reset();
        ui.requestWebGLRender();
    }
    const change = modern => {
        history.replaceState(null, '', location.pathname + location.search + (modern ? '' : '#clasica'));
        switchLayout(modern);
    };
    el('classic').onclick = e => { e.preventDefault(); change(false); };
    el('returnStudio').onclick = () => change(true);
    window.addEventListener('hashchange', () => switchLayout(location.hash !== '#clasica'));
}

export function visibleImage() {
    // Intersección del lienzo con la foto (object-fit: contain), una vez
    // aplicados el zoom y el desplazamiento del visor.
    const { width, height } = el('viewerCard').getBoundingClientRect();
    const img = el('canvasView');
    const scale = Math.min(width / img.width, height / img.height);
    function axis(span, pixels, offset) {
        const pad = (span - pixels * scale) / 2;
        const start = Math.max(0, pad * zoom.scale + offset);
        const end = Math.min(span, (span - pad) * zoom.scale + offset);
        return [start, Math.max(0, end - start)];
    }
    const [left, w] = axis(width, img.width, zoom.translateX);
    const [top, h] = axis(height, img.height, zoom.translateY);
    return { left, top, width: w, height: h };
}

export function bindLayout() {
    const handle = el('railHandle');
    const rail = el('rail');
    const workspace = document.querySelector('.workspace');
    const key = 'arqueostretch_rail_width';
    let wanted = 0;
    try { wanted = Number(localStorage.getItem(key)) || 0; } catch {}
    function resize() {
        const max = Math.floor(workspace.clientWidth * .50);
        if (!max) return;
        const w = Math.round(Math.max(308, Math.min(max, wanted || Math.max(322, innerWidth * .22))));
        workspace.style.setProperty('--rail-width', w + 'px');
        handle.setAttribute('aria-valuemin', '308');
        handle.setAttribute('aria-valuemax', max);
        handle.setAttribute('aria-valuenow', w);
    }
    function save() {
        try { localStorage.setItem(key, wanted); } catch {}
    }
    function reset() { wanted = 0; resize(); save(); }
    el('resetLook').addEventListener('click', reset);
    handle.ondblclick = reset;
    handle.onpointerdown = e => {
        if (e.button !== 0) return;
        handle.setPointerCapture(e.pointerId);
        e.preventDefault();
    };
    handle.onpointermove = e => {
        if (!handle.hasPointerCapture(e.pointerId)) return;
        const box = workspace.getBoundingClientRect();
        wanted = (body.dataset.side === 'left' ? e.clientX - box.left : box.right - e.clientX) - 7;
        resize();
    };
    handle.onlostpointercapture = save;
    handle.onkeydown = e => {
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
        e.preventDefault();
        const direction = body.dataset.side === 'left' ? 1 : -1;
        wanted = e.key === 'Home' ? 308 : e.key === 'End' ? workspace.clientWidth / 2 :
            rail.offsetWidth + (e.key === 'ArrowRight' ? 20 : -20) * direction;
        resize();
        save();
    };
    new ResizeObserver(resize).observe(workspace);
    // Número de columnas calculado sobre la superficie útil, sin estirar la foto.
    new ResizeObserver(([entry]) => {
        const { width, height } = entry.contentRect;
        if (!width || !height) return;
        const columns = width < 340 && height > width * 2 ? 2 : width < 456 ? 3 : 4;
        el('proofs').style.setProperty('--cols', columns);
        el('proofs').style.setProperty('--rows', 12 / columns);
    }).observe(el('proofs'));
    resize();
}

export function bindPixelView() {
    const button = el('pixelView');
    window.addEventListener('as:zoom', () => button.setAttribute('aria-pressed', String(zoom.pixelMode)));
    button.onclick = async () => {
        if (!ui.currentOriginalData || !ui.sourceBlob || button.disabled) return;
        if (zoom.pixelMode) { zoom.reset(); return; }
        const source = ui.sourceBlob;
        if (roi.drawMode) roi.toggleDrawMode();
        const full = () => ui.currentOriginalData.width === ui.sourceSize.width &&
            ui.currentOriginalData.height === ui.sourceSize.height;
        if (!full() && ui.getPreviewQuality() !== 'native') {
            button.disabled = true;
            try {
                el('previewQuality').value = 'native';
                ui.setPreviewQuality('native');
                await ui.reloadPreview();
            } finally { button.disabled = false; }
        }
        if (source !== ui.sourceBlob || body.dataset.view !== 'edit') return;
        if (!full()) {
            ui.updateStatus('La foto supera el límite del visor. El PNG se exporta a resolución completa.', 'warn');
            return;
        }
        zoom.showPixels();
    };
}

// Filtro de campo opcional. Se envía un único cuadro cada vez y la
// captura final sigue leyendo el vídeo original, nunca el lienzo reducido.
export function bindCameraPreview() {
    const video = el('videoPreview'), screen = el('liveCanvas'), select = el('liveFilter');
    const sample = document.createElement('canvas');
    const ctx = sample.getContext('2d', { willReadFrequently: true });
    const output = screen.getContext('2d');
    let timer, worker;
    for (const [id, [name]] of Object.entries(labels)) select.add(new Option(name, id));

    function stop() {
        clearTimeout(timer);
        worker?.terminate();
        worker = null;
        screen.hidden = true;
    }
    function fail() {
        stop();
        select.value = '';
        ui.updateStatus('No se pudo mantener el filtro en vivo. Se muestra la cámara original.', 'warn');
    }
    function frame() {
        if (!worker || !camera.isActive || document.hidden) { stop(); return; }
        if (video.readyState < 2 || !video.videoWidth) {
            timer = setTimeout(frame, 120);
            return;
        }
        const scale = Math.min(1, 512 / Math.max(video.videoWidth, video.videoHeight));
        const w = Math.max(1, Math.round(video.videoWidth * scale));
        const h = Math.max(1, Math.round(video.videoHeight * scale));
        if (sample.width !== w || sample.height !== h) {
            sample.width = w;
            sample.height = h;
        }
        try {
            ctx.drawImage(video, 0, 0, w, h);
            const image = ctx.getImageData(0, 0, w, h);
            worker.postMessage({ image, filters: [select.value], scale: 1,
                percent: ui.getActiveConfig().percent, levels: ui.getRenderParams().levels }, [image.data.buffer]);
        } catch { fail(); }
    }
    function restart() {
        stop();
        if (!camera.isActive || !select.value || !body.classList.contains('studio') || document.hidden) return;
        try {
            const current = worker = new Worker('worker/proofs.js?isolated=1', { type: 'module' });
            current.onerror = fail;
            current.onmessage = ({ data }) => {
                if (current !== worker || !camera.isActive) return;
                if (data.error) { fail(); return; }
                if (screen.width !== data.image.width || screen.height !== data.image.height) {
                    screen.width = data.image.width;
                    screen.height = data.image.height;
                }
                output.putImageData(data.image, 0, 0);
                screen.hidden = false;
                timer = setTimeout(frame, 65);
            };
            frame();
        } catch { fail(); }
    }
    select.onchange = restart;
    new MutationObserver(() => {
        if (!camera.isActive) select.value = '';
        restart();
    }).observe(video, { attributes: true, attributeFilter: ['class'] });
    el('snap').addEventListener('click', () => {
        if (select.value && video.videoWidth) {
            el('filterSelect').value = select.value;
            ui.currentAlgMode = select.value;
            ui.updateInterfaceLabels();
        }
    }, true);
    document.addEventListener('visibilitychange', restart);
    window.addEventListener('pagehide', stop);
}
