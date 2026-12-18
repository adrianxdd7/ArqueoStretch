import { el } from './dom.js';
import { ZoomController as zoom } from './zoom-controller.js';
import { UIController as ui } from './ui-controller.js';
import { RoiSelector as roi } from './roi-selector.js';
import { TrainingMarker as training } from './training-marker.js';
import { Toast } from './toast.js';

const key = 'arqueostretch_tutorial_seen';
const steps = [
    ['edit', '#sources, .open-actions', 'Abre una fotografía',
        'Elige una imagen o abre la cámara. Puedes probar un filtro en directo antes de capturar. La foto se procesa en tu dispositivo.',
        'Open a photo', 'Choose an image or open the camera. You can try a live filter before taking the shot. Your photo is processed on this device.'],
    ['edit', '#proofs', 'Busca el pigmento',
        'Compara las miniaturas y elige una para verla en grande. Prueba YBR para rojos, YBK para carbón o LAB si hay sombras. Los colores del realce son orientativos.',
        'Look for pigment', 'Compare the thumbnails and pick one to see it full size. Try YBR for reds, YBK for charcoal or LAB for shadows. Enhanced colours are for interpretation only.'],
    ['edit', '#power', 'Ajusta la intensidad',
        'Sube la intensidad poco a poco. Si aparecen manchas en toda la roca, bájala y contrasta el resultado con el original. En Ajustes puedes cambiar los niveles.',
        'Adjust intensity', 'Raise intensity gradually. If speckles appear all over the rock, lower it and check against the original. Open Settings to adjust levels.'],
    ['edit', '#region, #adjust', 'Elige una zona de cálculo',
        'Con un filtro de color, dibuja un rectángulo sobre el pigmento. El cálculo usa esa muestra y realza toda la foto. El marco discontinuo indica qué zona sigue activa. En móvil está en Ajustes.',
        'Choose a sample area', 'With a colour filter, draw a rectangle over the pigment. The sample guides enhancement across the entire photo. The dashed outline marks the active area. On mobile, look in Settings.'],
    ['edit', '#actions', 'Comprueba el resultado',
        'Mantén pulsado Original para ver la foto sin realce. Con Dividir puedes desplazar la separación. En ordenador, la Lupa muestra el filtro solo bajo el cursor.',
        'Check the result', 'Hold Original to see the unprocessed photo. Drag the divider in Split view. On desktop, Lens shows the filter only under the cursor.'],
    ['compare', '#rail', 'Compara la misma zona',
        'Elige dos o cuatro vistas y un filtro en cada una. El zoom y el desplazamiento se sincronizan. Pulsa Usar para llevar tu elección a Realce y revisar el detalle.',
        'Compare the same area', 'Choose two or four views and a filter in each. Zoom and pan stay in sync. Select Use to inspect your choice in Enhance.'],
    ['edit', '#views [data-view="trace"]', 'Calco experimental',
        'Marca ejemplos de pintura y roca para estimar la forma de los trazos. El mapa muestra semejanza con tus muestras. Comprueba los contornos en la fotografía.',
        'Experimental tracing', 'Mark examples of paint and rock to estimate the shape of the marks. The map shows similarity to your samples. Check the outlines against the photograph.'],
    ['edit', '#download', 'Guarda el trabajo',
        'Exporta el PNG a resolución completa y guarda los parámetros para repetir el proceso. Puedes volver a este tutorial desde Información.',
        'Save your work', 'Export a full-resolution PNG and save the settings to repeat your work. You can replay this tutorial from Information.']
];

export function initGuide(closePanel, setView, setInspect) {
    const dialog = el('guide'), card = dialog.querySelector('.guide-card');
    const highlight = dialog.querySelector('.guide-highlight');
    const next = el('guideNext'), prev = el('guidePrev');
    const intro = el('introGuide');
    let index, snapshot;
    try { intro.hidden = !!localStorage.getItem(key); } catch {}

    function position() {
        if (!dialog.open) return;
        const target = Array.from(document.querySelectorAll(steps[index][1])).find(n => n.offsetWidth);
        const box = target?.getBoundingClientRect();
        const w = card.offsetWidth, h = card.offsetHeight;
        const width = dialog.clientWidth, height = dialog.clientHeight;
        let x = (width - w) / 2, y = (height - h) / 2;
        highlight.hidden = !box;
        if (box) {
            Object.assign(highlight.style, {
                top: box.top - 3 + 'px', left: box.left - 3 + 'px',
                width: box.width + 6 + 'px', height: box.height + 6 + 'px'
            });
            x = box.left + (box.width - w) / 2;
            if (box.bottom + h + 30 < height) y = box.bottom + 16;
            else if (box.top > h + 30) y = box.top - h - 16;
            else if (box.left > w + 30) x = box.left - w - 16;
            else if (width - box.right > w + 30) x = box.right + 16;
            else highlight.hidden = true;
        }
        card.style.left = Math.max(12, Math.min(width - w - 12, x)) + 'px';
        card.style.top = Math.max(12, Math.min(height - h - 12, y)) + 'px';
    }

    function show(i) {
        index = i;
        const [view, , es, bodyEs, en, bodyEn] = steps[i];
        if (snapshot.photo && document.body.dataset.view !== view) setView(view, true);
        const english = document.documentElement.lang === 'en';
        el('guideProgress').textContent = 'Tutorial   ·   ' + (i + 1) + ' / ' + steps.length;
        el('guideTitle').textContent = english ? en : es;
        el('guideText').textContent = english ? bodyEn : bodyEs;
        el('guideOpen').hidden = i !== 0 || !!snapshot.photo;
        prev.hidden = !el('guideOpen').hidden;
        prev.disabled = i === 0;
        next.textContent = i === steps.length - 1 ? (english ? 'Done' : 'Terminar') : (english ? 'Next' : 'Siguiente');
        card.scrollTop = 0;
        position();
        next.focus({ preventScroll: true });
    }

    function start() {
        closePanel();
        Toast.hide();
        const { pixelMode, scale, translateX, translateY } = zoom;
        snapshot = { view: document.body.dataset.view, inspect: document.body.dataset.inspect,
            photo: ui.currentOriginalData, zoom: { pixelMode, scale, translateX, translateY },
            selecting: roi.drawMode, marking: training.mode };
        if (snapshot.photo) {
            setView('edit', true);
            zoom.reset();
        }
        intro.hidden = true;
        try { localStorage.setItem(key, '1'); } catch {}
        dialog.showModal();
        show(0);
    }
    function finish() {
        if (!dialog.open) return;
        dialog.close();
        if (snapshot.photo && snapshot.photo === ui.currentOriginalData && document.body.classList.contains('studio')) {
            setView(snapshot.view, true);
            setInspect(snapshot.inspect || '');
            if (snapshot.selecting && !roi.drawMode) roi.toggleDrawMode();
            if (snapshot.marking) training.setMode(snapshot.marking);
            Object.assign(zoom, snapshot.zoom);
            zoom.clampTranslate();
            zoom.applyTransform();
        }
        snapshot = null;
    }
    dialog.oncancel = e => { e.preventDefault(); finish(); };
    el('guideExit').onclick = finish;
    el('guideOpen').onclick = () => el('uploadInput').click();
    next.onclick = () => index === steps.length - 1 ? finish() : show(index + 1);
    prev.onclick = () => show(index - 1);
    dialog.onkeydown = e => {
        if (e.key === 'ArrowLeft') prev.click();
        if (e.key === 'ArrowRight') next.click();
    };
    new ResizeObserver(position).observe(card);
    window.addEventListener('resize', position);
    window.addEventListener('hashchange', finish);
    window.addEventListener('as:photo', () => {
        if (!dialog.open) return;
        if (snapshot.photo) { finish(); return; }
        snapshot.photo = ui.currentOriginalData;
        snapshot.view = 'edit';
        snapshot.zoom = { pixelMode: false, scale: 1, translateX: 0, translateY: 0 };
        requestAnimationFrame(() => { if (dialog.open) show(1); });
    });
    intro.onclick = el('infoGuide').onclick = el('tutorial').onclick = start;
}
