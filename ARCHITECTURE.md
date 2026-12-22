# Arquitectura y mapa técnico

Mapa técnico de 0.19.0 en revisión. [README.md](README.md) contiene la explicación matemática y las convenciones de diseño.

## Flujo de datos

1. `index.html` carga `styles.css`, `studio.css`, `version.js`, `app.js`. Este importa el controlador real en `js/ui-controller.js`, inicializa el estudio (`js/studio.js`) y registra la PWA.
2. `js/image-loader.js` carga la foto y deriva RAW/TIFF a `worker/photo-import.js`; TIFF usa `worker/tiff.js` y RAW usa LibRaw compilado a WASM, servido desde dist/vendor/raw. El resultado especial es una copia de trabajo PNG a resolución completa sin metadatos de cámara, RGB 8 bits. El fichero de origen sigue siendo necesario para conservación científica.
3. El controlador coordina presets, resolución, ROI, niveles y vistas. `js/processing-controller.js` comunica con `worker.js` (worker modular); `js/webgl-pipeline.js` dibuja la previsualización.
4. `worker/stretch.js` calcula estadísticas y constantes (PCA, percentiles) con los espacios de `worker/color-space.js` y álgebra `worker/linalg.js`. La exportación reutiliza constantes de tratamiento cuando corresponde. Los filtros de estructura (`worker/structural-filters.js`) requieren vecindad y márgenes de banda.
5. `js/export-manager.js` fija las opciones y serializa los parámetros antes de esperar al worker. `worker.js` envía las mismas filas RGB a `worker/png-writer.js` o `worker/tiff-writer.js`. JPEG usa un canvas para recodificar el PNG. `js/analysis-parameters.js` valida constantes y reescala la ROI del JSON.
6. Extracción de forma: `js/training-marker.js`, `js/shape-extractor.js`, `worker/shape-classifier.js`, `worker/morphology.js`: muestras sobre original, estimación gaussiana pintura/soporte, umbral/limpieza y exportación. No equivale a segmentación objetiva del pigmento.

### Capa de anotaciones en 0.18

- `js/annotations.js` gestiona trazado, teclado y edición en ambos diseños. El SVG se sitúa en `viewportInner`, fuera del canvas y del worker. La superficie de captura solo intercepta gestos al dibujar. El encaje usa la proporción real de la vista previa y el rectángulo transformado del canvas.
- `js/annotation-layer.js` valida y dibuja `annotations` de versión 1. La capa lleva `width`, `height` de la fuente orientada y una lista `items`. Las marcas tienen `type`, `label` y `a: {x,y}`. Para `zone` y `distance` se guarda también `b`. Origen en la esquina superior izquierda. Los bordes opuestos están en (ancho, alto). Se mantienen las coordenadas fraccionarias originales al cambiar de resolución. El redondeo de distancias solo se aplica a la etiqueta.
- `readAnalysis` valida dimensiones, extremos, etiquetas y número de marcas antes de cambiar la interfaz. Importar sin capa conserva las observaciones de la foto actual. Si hay observaciones y se importa otra capa, se pide confirmación. Cambiar de foto borra la capa, el último borrado y el permiso de inclusión en el JSON habitual.
- Los SVG usan nodos de texto y atributos controlados. La composición toma una copia de la capa al pulsar el botón e incrusta el PNG procesado mediante fragmentos Base64. No se crea un segundo canvas de imagen completa. Los textos se incluyen expresamente al exportar desde el editor, sin depender de la visibilidad de la capa. No se añaden notas a ASW1 ni a los favoritos.

### Exportación en 0.17

- El TIFF usa un directorio little-endian, orientación 1, muestras RGB contiguas y resolución relativa 1:1 sin unidad. Las bandas completas tienen un número par de filas para alinear los offsets incluso con ancho impar. El escritor sella cada banda en un Blob antes de reutilizar el búfer. La salida completa y la imagen decodificada siguen consumiendo recursos.
- `reproducibility.schemaVersion` identifica el esquema aditivo. `algorithmVersion: 1` identifica las fórmulas de exportación de referencia de 0.16.2. Revisar este número si cambian los cálculos. La versión de la aplicación sigue en `version`. La revisión describe cómo se aplica el tratamiento, sin atribuir una versión de origen a una matriz importada.
- `input.decoder` distingue navegador, cámara, TIFF y RAW. `input.bitsPerSample` solo se informa para TIFF. No se conserva otra copia de la fuente para crear este registro. `sampleStepsPx` reutiliza `structuralScales` con el cociente de anchuras y solo incluye el segundo paso para DoG.
- Los campos nuevos son descriptivos. El importador sigue leyendo `processing`, `derivedConstants` e `image`. Los ajustes ASW1 y el escalado de ROI mantienen su significado.

### Invariantes desde 0.16.3

- La cola de previsualización procesa color y estructura. La copia RGBA transferida al worker puede reutilizarse como destino. La fuente del controlador permanece intacta. Las respuestas obsoletas se descartan antes de habilitar la exportación.
- En estructura, `applyStructuralPreview` y la exportación comparten `applyStructuralScaled`. La vista completa replica el origen local de cada banda de 4 000 000 de píxeles objetivo y su margen, incluso cuando procesa la imagen de una sola vez. Cambiar ese origen afecta a la interpolación fraccionaria. El visor aplica la tabla de niveles RGB8 en WebGL2 y la exportación y las miniaturas la aplican en CPU.
- Al perder WebGL2 se suspende el dibujo. La restauración recrea el programa, los uniformes, el VAO y las texturas. Se recupera la vista desde los datos de CPU, incluida la vista temporal del original.
- El calco clásico agrupa todas las zonas por clase. El modo opcional Soporte multicolor calcula en `worker/shape-classifier.js` una gaussiana por marca de soporte antes de combinar las densidades con peso 1/n. El rechazo usa la menor distancia de Mahalanobis entre todos los perfiles, incluido el de pintura. Se conserva el umbral de distancia 4. La salida del worker comparte los perfiles entre visor y exportaciones, y el cambio de método invalida la revisión de muestras.
- La limpieza del calco identifica cada solicitud por versión de imagen y revisión de máscara. Solo se envía la revisión pendiente más reciente. No se sustituye una máscara pendiente por el mapa continuo al exportar SVG.

## Localización por tarea

| Función | Archivos principales |
|---|---|
| Distribución, paneles, lupa/división | studio.css, js/studio.js, js/refine.js, styles.css, index.html |
| Información de la imagen | js/refine.js mueve el mismo `#readout` entre el diseño clásico y `#viewerInfo` en la barra inferior. js/ui-controller.js sincroniza los dos selectores de calidad al cargar la vista. |
| Revisión manual | js/trace-tools.js conserva trazos relativos a la fuente y el historial de edición. js/trace-geometry.js se comparte con worker.js para calcular intervalos de píxeles y aplicar retoques por filas al alfa del PNG revisado. |
| Comparación y muestras | js/proofs.js, worker/proofs.js, js/layout.js |
| Zoom, minimapa, ROI | js/zoom-controller.js, js/minimap.js, js/roi-selector.js |
| Importación/cámara | js/image-loader.js, worker/photo-import.js, worker/tiff.js, js/camera-controller.js |
| Presets, niveles, filtros | js/ui-controller.js, js/filters.js, js/intensity-scale.js, js/histogram-controller.js, worker/stretch.js, worker/color-space.js |
| Configuraciones y geolocalización | js/favorites-manager.js, js/analysis-parameters.js, js/gps-manager.js, js/export-manager.js |
| Idiomas y tutorial | js/translations.js, js/language.js, js/guide.js |
| Pruebas, release y offline | tests.html, version.js, sw.js, manifest.json, build.mjs, server.py, vercel.json |

Los archivos de raíz con nombres `ui-controller.js`, `webgl-pipeline.js`, `shape-extractor.js` y `shape-classifier.js` coexisten con módulos activos en js/worker. La entrada actual usa los módulos de carpeta. Antes de editar o retirar esas copias, comprobar toda referencia, compatibilidad y posible uso por versiones antiguas; no asumir que son el lugar correcto.

## Despliegue

No hay framework ni compilación del JavaScript propio. `npm run build` copia los assets y LibRaw (`libraw-wasm` 1.6.0 en package.json) a dist/. Vercel usa dist y COOP same-origin / COEP require-corp. `server.py` sirve dist con los mismos encabezados. El servidor de desarrollo no sube imágenes. `sw.js` mantiene una lista explícita de recursos offline y una caché derivada de APP_VERSION.

Por tanto, cambiar rutas o añadir recursos obliga a revisar imports, lista del service worker y build. No depender de CDNs externos. El entorno de producción se actualiza al cambiar main; un PR permite revisión previa sin promocionar la rama automáticamente a producción.

## Límites deliberados

- Procesamiento local, sin backend ni cuentas; WebGL2; memoria/canvas variables según navegador y dispositivo.
- RAW: compatibilidad dependiente de cámara/compresión. TIFF clásico por bandas (ver README para subconjunto exacto); no perfiles ICC convertidos en ese decodificador.
- Profundidad actual de trabajo RGB8: conservar el RAW/TIFF como fuente; no confundir contenedor de salida con profundidad real.
- Falso color y calco experimental: siempre conservar fuente y parámetros; coordenadas arqueológicas sensibles.

Si se altera esta arquitectura o un límite, actualizar este mapa y README con lo realmente verificado.
