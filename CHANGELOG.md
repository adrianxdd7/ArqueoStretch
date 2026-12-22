# Historial de cambios

Este registro comienza con la base pública 0.16.1; no reconstruye artificialmente las versiones anteriores. Consultar el historial Git para ellas. Describir en cada nueva release cambios relevantes, limitaciones y migraciones, no una lista de cada modificación de código.

## 0.19.0 — en revisión

- 0.19.0-rc.3 incorpora **Soporte multicolor** como opción experimental. Con dos o más marcas se ajusta un perfil por muestra de roca. El modo clásico sigue activo por defecto. Los archivos multicolor indican el número de perfiles en el nombre. La comparación sintética y sus límites se documentan en TESTING.md.

- La pestaña muestra «ArqueoStretch» en todos los idiomas. El icono de bienvenida conserva el contorno de la imagen sin el borde claro superpuesto.
- Ficha compacta a la izquierda del zoom, fuera de la fotografía. Incluye un selector de calidad sincronizado con Ajustes y 1:1. En pantallas estrechas y en Comparar se abre desde el botón de información de la barra inferior.
- Calco experimental. Se puede marcar pintura y soporte con pincel o rectángulo, deshacer la última muestra, ocultar las marcas y regular la opacidad. La revisión manual permite delimitar una figura, añadir y borrar áreas y descargar un PNG independiente a resolución completa.
- La revisión 0.19.0-rc.2 utiliza una caché propia. La entrada `actualizar.html` comprueba la actualización antes de abrir la aplicación.
- Calco experimental. Al añadir o borrar muestras se descartan el mapa y la limpieza anteriores, incluidas las respuestas pendientes. Las tres exportaciones de calco se habilitan de nuevo al recalcular. Se conserva el método de clasificación.

## 0.18.0 — en revisión

- Anotaciones manuales de puntos y zonas y medidas en píxeles de la foto orientada. Edición de texto, visibilidad y recuperación del último borrado en los dos diseños y los ocho idiomas.
- Guardado explícito de notas en el JSON de parámetros, importación validada, capa SVG transparente y composición opcional con el realce PNG. Las salidas fotográficas conservan sus píxeles.
- Las anotaciones se mantienen en memoria hasta cambiar de foto o cerrar la aplicación. Guardar el JSON para retomarlas. No se ha incorporado calibración física ni identificación automática de motivos.

## 0.17.0 — en revisión

- Exportación fotográfica TIFF clásico sin compresión en original, procesada y comparativa. Guarda RGB8 opaco a resolución completa, con los mismos valores que PNG. Disponible también sin conexión y en los ocho idiomas.
- El JSON añade información sobre método, versión de cálculo, entrada, constantes o pasos de muestreo y salida. Se mantienen los campos previos y la lectura de JSON y ASW1. No se incluye huella de la foto.
- Se conservan las fórmulas, los límites de importación y el calco. No se recuperan los 16 bits ni los metadatos del fichero de cámara. Los TIFF grandes requieren más espacio que los PNG comprimidos.

## 0.16.3 — 2026-12-21

- Calco. Al mover el umbral o el radio, se oculta la máscara anterior y se espera a la última apertura antes de habilitar el contorno SVG. La silueta PNG se calcula sobre la fuente completa con los valores que tenía al iniciar la descarga.
- DoG y enfoque. Se ha tomado como referencia la exportación de 0.16.2. El visor puede verse distinto al de versiones anteriores, sobre todo en bordes de color. El enfoque usa la diferencia de luminancia y ambos filtros redondean a RGB8 antes de aplicar los niveles. Se mantiene la aritmética de las bandas de exportación.
- WebGL2. Al recuperar el contexto se reconstruyen los recursos y se vuelve a dibujar el fotograma disponible, sin cambiar la selección ni recalcular las constantes.
- Memoria. Se reutilizan las copias transferidas al worker, filas de desenfoque, espacio de limpieza y texturas. Se liberan los bitmap incluso ante errores. Se mantienen los límites de resolución.
- Compatibilidad. Los JSON y códigos ASW1 anteriores no requieren migración. El clasificador, la apertura, los espacios de color y los parámetros de exportación se conservan. Se añaden regresiones y se guarda la suite junto a los módulos de cada versión en la caché local.

## 0.16.2 — 2026-12-19

Corrección de reproducibilidad al cambiar la resolución de vista previa o activar `1:1` tras importar parámetros JSON.

- Al cambiar la resolución de vista previa o pulsar `1:1` sobre la misma fotografía tras importar un `.json` con `derivedConstants`, se conservan las constantes restauradas en lugar de recalcularlas en silencio.
- La zona de cálculo (ROI) se reescala en ambos ejes (y desde sus dimensiones de referencia cuando proviene de un `.json`) sin deriva acumulativa ni descarte de zonas pequeñas; cargar otra fotografía o modificar deliberadamente el filtro, la intensidad o la selección sigue recalculando con normalidad.
- Compatibilidad mantenida con los `.json` anteriores; sin cambios en las fórmulas de los filtros, el diseño ni la resolución máxima.
- Pruebas de regresión añadidas en `tests.html` y documentación de continuidad del desarrollo incorporada desde `main` (`AGENTS.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `TESTING.md`, `CONTRIBUTING.md`).
- Sin cambios en los límites conocidos: motor RGB8, compatibilidad RAW/TIFF dependiente del formato y verificación en dispositivos físicos pendiente.

## 0.16.1 — 2026-12-19

Base consolidada en main, commit `209357f` (PR #3, «Visor, cámara, comparación e importación RAW y TIFF»).

- Visor, comparación, cámara en directo e importación de RAW/TIFF en la versión publicada.
- La documentación de esta versión describe también el minimapa, el tutorial, idiomas, trabajo a resolución configurable, exportación PNG/JPEG/JSON y calco experimental.
- El motor trabaja en RGB8. Compatibilidad RAW depende del formato/cámara y TIFF tiene un subconjunto documentado. La cámara en directo es experimental.
- Los casos sintéticos TIFF/DNG existen en tests.html. Este registro no afirma que todas las combinaciones reales de cámara/navegador estén verificadas.

Fuente: README.md, version.js y el historial de main. Para notas exhaustivas de cambios, consultar PR #3.
