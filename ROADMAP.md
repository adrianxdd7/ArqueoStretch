# Roadmap de ArqueoStretch

Propuesta inicial (19-12-2026), a partir de la versión 0.16.1 de main. Versiones objetivo orientativas, no fechas ni compromisos. Prioridad: P0 bloqueante, P1 siguiente hito, P2 opcional. Marcar tareas solo con evidencia y revisar este documento al cerrar cada hito.

## Dirección

Herramienta libre para arqueología de campo y gabinete, independiente de DStretch, capaz de producir tratamientos transparentes, reproducibles y exportables sin transmitir imágenes. Evolucionar sobre la PWA existente; no perseguir funciones por cantidad ni sustituir la arquitectura sin un motivo demostrado.

## Base 0.16.1 (ya presente en main)

- Realce por descorrelación y filtros estructurales, niveles, selección ROI y exportación con parámetros.
- Visor de estudio y clásico, comparación 2/4, minimapa, zoom, cámara experimental, tutorial e idiomas.
- Importación JPEG/PNG y formatos que soporte el navegador, además de TIFF y RAW mediante decodificación local; motor RGB8.
- Calco supervisado con mapa, silueta y SVG; funcionamiento offline.
- Pruebas existentes de matemáticas, traducciones, layout, worker, JSON, PNG y TIFF/DNG sintéticos. Su existencia no certifica ejecución reciente ni validación con fotografías arqueológicas reales.

## 0.16.x — estabilizar primero (P0)

Avance del 21-12-2026. La 0.16.2 conserva las constantes importadas y la selección al cambiar de resolución. La 0.16.3 se integró en main mediante la PR #6. Sus 36 pruebas cubren la vigencia del calco, DoG, enfoque, las diez salidas de color, ASW1 y la recuperación WebGL2. Ver [TESTING.md](TESTING.md) para repetir las comparaciones.

- [x] Ejecutar suite completa, build con RAW y prueba offline. En Chromium 141 con aislamiento local, la base 0.16.3 pasó 36/36. La candidata 0.17.0 pasó 42/42 con red y 42/42 sin conexión, incluido el DNG sintético.
- [ ] Crear conjunto de pruebas pequeñas, con licencia y sin localizaciones sensibles. Mantener los TIFF/DNG sintéticos y añadir TIFF RGB 8/16 bits, endian, compresiones admitidas, orientación, alfa y casos inválidos.
- [ ] Cuando se disponga de fotografías RAW reales autorizadas, validar DNG/NEF/ARW/CR2/CR3 según disponibilidad; registrar cámara, compresión y resultado real, sin prometer cobertura total.
- [ ] Revisar importación/exportación, pérdida de precisión o metadatos, mensajes de fallo y memoria con imágenes grandes; validar calidad de escritorio, móvil, comparación, minimapa y actualización PWA.
- [ ] Establecer regresión de referencia pixel a pixel para filtros/JSON y revisar si hay módulos de raíz obsoletos. No borrarlos sin análisis de referencias.
- [ ] Valorar una comprobación CI reproducible que ejecute el navegador y no omita RAW; no empezar reescribiendo toda la infraestructura.

Salida: suite sin fallos conocidos, limitaciones publicadas, casos no probados identificados, aceptación del responsable.

## 0.17 — exportación y reproducibilidad (P1)

- [x] Exportar TIFF RGB8 por bandas, manteniendo PNG/JPEG y las dimensiones. Se aplaza WebP. La vía de canvas volvería a imponer un límite de tamaño y habría que validar el codificador y la compresión en cada navegador.
- [x] Comprobar TIFF con Pillow e ImageMagick, incluida entrada RGBA y orientación EXIF. [TESTING.md](TESTING.md) describe la comparación de canales y las comprobaciones del límite de archivo.
- [ ] Medir memoria con fotografías grandes en dispositivos físicos y comprobar los límites prácticos en Firefox y Safari.
- [x] Incluir versión de aplicación y algoritmo, dimensiones, método y datos de exportación en el JSON sin cambiar la interpretación de JSON/ASW1 anteriores.
- [ ] Reservar la huella de imagen para una versión posterior. La comprobación de dimensiones no garantiza que se trate de la misma fotografía.
- [x] Estudiar el paquete de documentación. Se mantienen imagen y parámetros como archivos separados. Un futuro ZIP requeriría consentimiento específico para adjuntar la fuente, advertir de EXIF y ubicaciones, y limitar copias en memoria. Tras revelar RAW, la copia de trabajo no reemplaza al negativo.
- [x] Documentar «original», orientación, metadatos y profundidad en [README.md](README.md).

Salida: formatos comprobados y reimportación reproducible, sin alterar los resultados anteriores salvo cambio aprobado.

## 0.18 — documentación arqueológica (P1)

- [x] Anotar puntos y zonas en una capa separada, con guardado explícito en el JSON. Verificar que la ROI y las constantes se conservan.
- [x] Medir segmentos en píxeles de la fuente orientada, con independencia del zoom y de la resolución de trabajo.
- [ ] Acordar la calibración física y la escala gráfica con referencia explícita, comprobando límites de perspectiva y plano de medida. No inferir escala por EXIF de cámara.
- [x] Exportar la capa SVG y una composición opcional con el PNG realzado. Mantener el tratamiento fotográfico independiente de las observaciones.

## 0.19 — visor, calco y análisis (P1/P2)

- [x] Simplificar título e icono. Colocar los datos de la foto y el selector de calidad a la izquierda del zoom, bajo el visor.
- [x] Añadir pincel de muestras, deshacer, opacidad del mapa y revisión manual con delimitación y PNG independiente.
- [x] Probar un modo opcional de varios perfiles de soporte, con comparación sintética frente al clásico.
- [ ] Revisar incertidumbre y píxeles sin clasificar. Contrastar ambos modos con zonas de referencia reales, incluidas sombras y roca de color próximo a la pintura.
- [ ] Guardar muestras, parámetros, umbral y radios de limpieza, incluyendo resolución de referencia; mejorar reproducibilidad del calco.
- [ ] Comparar contra casos anotados por especialistas (no tratar una silueta generada como verdad de terreno).
- [ ] Evaluar nuevos métodos solo con fundamento y casos comparables, sin IA generativa que invente motivos.

## 0.20 — sesiones y proyectos (P2)

- [ ] Guardar/recuperar sesiones de forma local; diseño de formato, versiones y límites de almacenamiento.
- [ ] Historial reversible de ajustes y varias fotografías por proyecto, con control de qué datos se conservan.
- [ ] Exportación portátil y restauración probada sin cuenta ni nube; advertir sobre limpieza del almacenamiento/navegación privada.

## 0.21+ — rendimiento y procesamiento (P2)

- [ ] Perfilado de memoria y tiempo en dispositivos reales; no sacrificar resultados por rapidez.
- [ ] Estudiar procesamiento por lotes, cancelación, reutilización de constantes con semántica explícita y exportaciones independientes.
- [ ] Estudio de viabilidad del pipeline nativo de mayor profundidad: decodificación, color, estadísticas, GPU/worker, formatos y validación. Solo implementar tras aprobar diseño y coste.
- [ ] Evaluar otras técnicas para microrrelieve y documentación; diferenciar tratamiento fotográfico de reconstrucción 3D.

## 0.9 → 1.0 — versión científica estable

- [ ] Validación cruzada con casos reales autorizados, publicando parámetros, métodos, incertidumbre, limitaciones y comparación documentada con herramientas externas de referencia.
- [ ] Evaluación de reproducibilidad entre dispositivos/versiones y manual de campo/gabinete; tutorial, accesibilidad e idiomas revisados.
- [ ] Revisar licencias, referencias científicas, dependencias y política de privacidad; estrategia de versiones, incidencias y mantenimiento.
- [ ] Valorar CITATION.cff y depósito de una release en Zenodo para DOI, con decisión del responsable sobre autoría y metadatos.

Cualquier nueva tarea debe especificar problema, beneficio arqueológico o técnico, criterios verificables, riesgos de regresión y prioridad. Si una tarea no puede validarse, se mantiene pendiente.
