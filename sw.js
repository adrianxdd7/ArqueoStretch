/* ArqueoStretch - service worker
 *
 * El HTML y los módulos se renuevan juntos al cambiar APP_VERSION.
 * El visor y el worker de calco deben compartir el protocolo de revisión de muestras.
 * Una caché por versión evita mezclar el visor nuevo con workers antiguos.
 */

// APP_VERSION viene de version.js: una sola cifra que mantener al día,
// en vez de un CACHE_NAME independiente que es fácil olvidar sincronizar.
importScripts('./version.js');
const CACHE_NAME = 'arqueostretch-v' + APP_VERSION;

const ASSETS = [
    './',
    './index.html',
    // Ejecutar las regresiones con los módulos de la misma versión, también sin red.
    './tests.html',
    './styles.css',
    './version.js',
    './app.js',
    './studio.css',
    './js/studio.js',
    './js/annotations.js',
    './js/annotation-layer.js',
    './js/guide.js',
    './js/language.js',
    './js/translations.js',
    './js/layout.js',
    './js/refine.js',
    './js/proofs.js',
    './worker/proofs.js?isolated=1',
    './js/dom.js',
    './js/intensity-scale.js',
    './js/filters.js',
    './js/analysis-parameters.js',
    './js/sliders.js',
    './js/dialog.js',
    './js/toast.js',
    './js/image-loader.js',
    './js/minimap.js',
    './worker/photo-import.js',
    './worker/tiff.js',
    './vendor/raw/libraw.js',
    './vendor/raw/libraw.wasm',
    './js/webgl-pipeline.js',
    './js/resizer-controller.js',
    './js/camera-controller.js',
    './js/histogram-controller.js',
    './js/favorites-manager.js',
    './js/zoom-controller.js',
    './js/roi-selector.js',
    './js/training-marker.js',
    './js/gps-manager.js',
    './js/processing-controller.js',
    './js/export-manager.js',
    './js/shape-extractor.js',
    './js/trace-tools.js',
    './js/trace-geometry.js',
    './js/ui-controller.js',
    './worker.js?isolated=1',
    './worker/linalg.js',
    './worker/color-space.js',
    './worker/stretch.js',
    './worker/shape-classifier.js',
    './worker/morphology.js',
    './worker/structural-filters.js',
    './worker/png-writer.js',
    './worker/tiff-writer.js',
    './manifest.json',
    './favicon.svg',
    './favicon.ico',
    './favicon-16x16.png',
    './favicon-32x32.png',
    './icon-192.png',
    './icon-512.png',
    './icon-512-maskable.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) =>
            // Se añaden uno a uno: si falta un archivo opcional (un icono, por
            // ejemplo) la instalación no se cae entera.
            Promise.all(ASSETS.map((url) => cache.add(new Request(url, { cache: "reload" })).catch(() => null)))
        ).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((key) => key.startsWith('arqueostretch-v') && key !== CACHE_NAME).map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

const assetURLs = new Set(ASSETS.map(path => new URL(path, self.location.href).href));

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET' || !assetURLs.has(request.url)) return;
    event.respondWith(caches.open(CACHE_NAME).then(async cache => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const response = await fetch(request);
        if (response.status === 200 && response.type === 'basic') {
            await cache.put(request, response.clone()).catch(() => {});
        }
        return response;
    }));
});
