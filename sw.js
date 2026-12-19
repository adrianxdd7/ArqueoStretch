/* ArqueoStretch - service worker
 *
 * Permite usar la aplicación sin conexión, que es lo normal en cuevas y
 * abrigos. Estrategia "stale-while-revalidate": se sirve al instante lo que
 * hay en caché y, en paralelo, se descarga la versión nueva para la próxima
 * vez. Así funciona sin cobertura sin quedarse anclada a una versión vieja.
 */

// APP_VERSION viene de version.js: una sola cifra que mantener al día,
// en vez de un CACHE_NAME independiente que es fácil olvidar sincronizar.
importScripts('./version.js');
const CACHE_NAME = 'arqueostretch-v' + APP_VERSION;

const ASSETS = [
    './',
    './index.html',
    './styles.css',
    './version.js',
    './app.js',
    './studio.css',
    './js/studio.js',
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
    './js/ui-controller.js',
    './worker.js?isolated=1',
    './worker/linalg.js',
    './worker/color-space.js',
    './worker/stretch.js',
    './worker/shape-classifier.js',
    './worker/morphology.js',
    './worker/structural-filters.js',
    './worker/png-writer.js',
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
                keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;

    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    event.respondWith(
        caches.open(CACHE_NAME).then(cache => cache.match(request)).then((cached) => {
            const network = fetch(request).then((response) => {
                if (response && response.status === 200 && response.type === 'basic') {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                }
                return response;
            }).catch(() => cached);

            return cached || network;
        })
    );
});
