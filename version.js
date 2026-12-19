// Fuente única de la versión de la aplicación.
// La leen app.js (vía <script>, contexto de página) y sw.js (vía
// importScripts, contexto de service worker) para no tener que mantener el
// número sincronizado a mano en dos sitios.
const APP_VERSION = "0.16.1-preview";
