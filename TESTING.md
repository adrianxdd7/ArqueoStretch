# Pruebas y criterios de aceptación

## Ejecutar en local

Desde la raíz del repositorio (Node/npm y Python 3 instalados):

```powershell
npm install
npm run build
py server.py
```

Si `py` no existe, usa `python server.py` (en Unix, `python3 server.py`). Abrir http://127.0.0.1:8000 y http://127.0.0.1:8000/tests.html. Reconstruir dist después de cambiar archivos; no abrir index.html con file://. Comprobar `window.crossOriginIsolated === true` en la consola: si es falso, la prueba sintética RAW se omite. Un resultado verde sin esa prueba no valida RAW. Revisar que el navegador no esté usando una caché de otra versión (perfil de pruebas nuevo o limpiar solo datos locales de ese entorno, nunca los del usuario sin permiso).

La suite en tests.html incluye matemáticas, traducciones y layout, CRC/PNG, clasificación, interacción con workers, JSON/ROI, miniaturas y ejemplos generados TIFF 16 bits rotado y DNG Bayer sin miniatura. No sustituye a imágenes reales ni a pruebas de interfaz.

## Regresión de 0.19.0

Se esperan **56 pruebas** con WebGL2, aislamiento y service worker. Repetir sin conexión tras la primera carga.

1. Comprobar el icono sin líneas claras, la pestaña «ArqueoStretch» en los ocho idiomas y la ausencia de datos en la bienvenida del estudio.
2. Abrir una foto de más de 1,2 Mpx. Cambiar de Rápida a 1:1 y volver. Las dimensiones de la vista deben seguir al lienzo, mientras que los datos del original permanecen iguales. Si el dispositivo limita Original, debe leerse «Reducida».
3. En escritorio, cambiar de calidad desde la ficha a la izquierda del zoom y comprobar el selector de Ajustes. En el móvil, abrir la ficha con el botón inferior de información y repetir. Probar Realce, Comparar, Calco, diseño clásico, minimapa y pantalla limpia.
4. Calcular un calco y añadir una muestra. Verificar que se retiran el mapa y las opciones de exportación hasta recalcular. Borrar las muestras durante el cálculo y comprobar que la respuesta tardía no reactiva el calco anterior.
5. Con ratón y pantalla táctil, elegir el pincel y marcar ambas clases. Ocultar las muestras y regular la opacidad. Exportar una silueta automática, delimitar la figura, añadir y borrar trazos. Comparar el alfa del PNG revisado y de la silueta automática. Volver a exportar la automática y comprobar la identidad de los píxeles. Deshacer y repetir con limpieza activada.
6. Con una instalación previa en el mismo origen, abrir `actualizar.html`. Verificar la versión 0.19.0-rc.3, volver a abrir sin red y comprobar que la ficha está fuera de la foto.
7. Marcar pintura y varias zonas de soporte. Exportar en clásico y en Soporte multicolor. Comprobar el sufijo del archivo, la invalidación al cambiar de método y que al desactivarlo se recupera el alfa original. Cambiar de foto y comprobar que se desactiva la opción.

### Comparación sintética de soporte multicolor

Ejecutar `node tests/support-benchmark.mjs`. Cada caso usa 10 000 píxeles
de pintura y 90 000 de roca, independientes de las muestras de entrenamiento
de 32 × 32 px. Se aplica el umbral del 50 % sin limpieza. La sensibilidad es
la fracción de pintura recuperada y la tasa de falsos positivos es la fracción
de roca incluida. Los píxeles sin clasificar se cuentan como no seleccionados.

| Caso | Marcas de roca | Roca incluida, clásico / multicolor | Pintura recuperada, clásico / multicolor |
|---|---:|---:|---:|
| Cuatro tonos representados | 4 | 23,21 % / 5,47 % | 99,38 % / 93,40 % |
| Roca rojiza oscurecida sin actualizar las muestras | 4 | 24,58 % / 23,91 % | 99,28 % / 93,50 % |
| Misma escena con una muestra del tono oscuro | 5 | 24,30 % / 8,96 % | 98,79 % / 87,41 % |
| Un tono con la misma distribución que la pintura, también muestreado | 5 | 24,71 % / 23,34 % | 98,91 % / 93,20 % |

Estos casos verifican el comportamiento del modelo en distribuciones simuladas.
Para estimar su utilidad arqueológica faltan imágenes autorizadas con zonas de
referencia independientes del entrenamiento.

## Regresión de 0.18.0

Se esperan **48 pruebas** en un navegador con WebGL2, aislamiento y service worker. Se mantienen los casos de 0.17 y se comprueban anotaciones, distancias, lectura de capas, eventos, exportación y persistencia al cambiar de vista. Repetir con la red desactivada después de instalar la PWA.

1. Abrir una foto vertical de prueba con márgenes. Marcar un punto, una zona en sentido inverso y una distancia tras ampliar. Los márgenes deben ignorarse al empezar. Comprobar la posición en 1:1, al encajar y al cambiar la resolución. Confirmar que la ROI, la matriz y los píxeles del PNG normal siguen iguales.
2. En un teléfono o mediante emulación táctil, tocar el centro de la foto. El editor debe abrirse una vez sin activar un segundo botón bajo el dedo. Arrastrar una distancia y comprobar que el visor no se desplaza. Repetir con teclado, cancelar una marca y verificar el número de entradas.
3. Ocultar y mostrar la capa, editar, borrar y deshacer. Abrir Comparar y Calco y volver a Realce. Probar ambos diseños y los ocho idiomas. Las observaciones del usuario deben conservar su idioma original.
4. Guardar JSON desde el editor y desde Exportar con y sin la casilla de anotaciones. Importar en la misma foto, cancelar una sustitución y probar un JSON antiguo sin capa. Abrir otra foto del mismo tamaño y verificar que no quedan marcas ni permiso de inclusión.
5. Leer los dos SVG como XML. Revisar textos con caracteres especiales, dimensiones de la fuente y ausencia de fotografía en el SVG independiente. El PNG incrustado en la composición debe conservar todos los bytes del PNG generado con los mismos ajustes. Probar también el caso de varios fragmentos Base64.

## Regresión de 0.17.0

Se esperan **42 pruebas** con aislamiento, LibRaw y service worker. Verificar que se ejecuta el DNG. Repetir tras la instalación, con la red desactivada, recargando `tests.html`. La prueba de caché por sí sola no comprueba el revelado sin conexión.

1. Exportar original, procesada y comparativa en TIFF y PNG con idénticos ajustes. Abrir en un lector independiente y comparar los bytes RGB decodificados, con tolerancia cero. La comparativa mide el doble de ancho y mantiene el alto. Probar una sola banda, varias bandas y última banda parcial.
2. Comprobar datos TIFF con el directorio sin transformar. Verificar tres muestras RGB de 8 bits, orientación 1, sin canal alfa ni coordenadas. Probar una entrada RGBA y un JPEG con rotación EXIF. Reabrir en ArqueoStretch. Las restricciones del importador se aplican también a las comparativas.
3. En una imagen grande, comprobar dimensiones del fichero y filas junto a cada unión. La prueba del límite de 4 GiB verifica la aritmética sin reservar esa cantidad de memoria. No garantiza que el dispositivo pueda crear cualquier fichero inferior al límite.
4. Guardar JSON con y sin imagen. Verificar que no contiene nombre de origen ni GPS por defecto, que la salida coincide con las opciones al pulsar Exportar y que el paso de muestreo refleja la resolución elegida. Reabrir el JSON en 0.16.3 con la misma foto y previsualización, comparar el PNG anterior con el TIFF nuevo.
5. Probar ambos diseños, escritorio y ancho móvil. Comprobar los ocho idiomas y conservar JPEG al 98 %, PNG como predeterminado y calco independiente.

## Regresión de 0.16.3

La base 0.16.3 tenía **36 pruebas** en un despliegue aislado con LibRaw y service worker. Comprobar de forma explícita el DNG y la presencia de LibRaw en caché. Sin aislamiento se omiten esas dos comprobaciones. Si la página de pruebas procede de una instalación anterior, abrir primero la aplicación y recargar tras la actualización del service worker. Si la consola indica una importación ausente, comprobar la versión servida antes de interpretar el resultado.

- Referencia de 0.16.2 en `229a8b5`. Carta determinista de 13 × 11 píxeles RGB8, sin ROI. Los diez realces de color usan `targetStd = 30`. Para DoG y enfoque se usan intensidad del 65 %, negro 13, gamma 1,37 y blanco 230. Los CRC32 se calculan sobre RGBA sin comprimir. Además se compara cada byte del visor y la miniatura con el PNG decodificado a igual resolución. La tolerancia es cero en estas pruebas.
- El caso de rampa de 19 × 1450 conserva el origen de la segunda banda de una foto de 3840 píxeles de ancho. Sin ese origen la interpolación de DoG puede alterar un nivel de gris. Comprobar también la exportación completa con diagonales y cruces de bandas.
- La prueba de pérdida de contexto utiliza dos ciclos de `WEBGL_lose_context`. Si la extensión no está disponible, marcar la prueba como no verificada en ese navegador. No equivale a simular un fallo físico de GPU.
- Comprobar las máscaras con arrastres rápidos, desactivación durante la limpieza, cambio de foto y exportación inmediata de SVG. El PNG se vuelve a calcular sobre la fuente completa, por lo que el SVG en vista reducida no es una referencia píxel a píxel del PNG.

## Lista antes de publicar (anotar resultado, navegador/dispositivo)

| Área | Comprobación mínima |
|---|---|
| Build/caché | Build sin error, recursos locales sin 404, WebGL2 y workers; instalación/recarga en modo avión después de primera carga y actualización entre versiones |
| Importación | JPG/PNG, TIFF sintético y DNG sintético. Cargar archivo inválido y grande: mensaje controlado, sin interfaz bloqueada. Probar fotografías reales autorizadas si se dispone |
| Visor | Escritorio y móvil (también Safari real si se puede), ambos diseños, original/encajar 1:1, zoom, desplazamiento, minimapa, lupa/división, panel ajustable, miniaturas y comparación |
| Realce | Filtros de color y estructura, intensidad, niveles, ROI y quitar ROI; cambio rápido no muestra resultados obsoletos; revisar original y exportado |
| Exportación | PNG y TIFF a dimensiones completas, JPEG con límites explícitos, original/realce/ambos, parámetros. Abrir archivos en un lector independiente y revisar que minimapa y controles no salgan en exportación |
| Reproducibilidad | JSON actual y antiguo, ASW1; misma imagen/constantes produce tratamiento equivalente; ROI se reescala, dimensiones inválidas se rechazan |
| Calco | Muestras de pigmento y soporte, mapa, no clasificados, umbral, limpieza, transparencia y SVG; no mezclar con selección de realce |
| Idioma/accesibilidad | Cambiar idiomas sin perder fotografía, etiquetas traducidas, teclado/foco/contraste, layout con etiquetas largas |
| Privacidad | Sin solicitudes que envíen foto, EXIF o GPS; coordenadas opcionales y precisión respetada; no subir archivos de campo a servicios externos |

Probar en los navegadores realmente disponibles y listar los omitidos. Emulación no equivale a prueba en iPhone/Android físico.

## Regresiones científicas

Si cambia una fórmula, conversión, redondeo, ROI, profundidad, shader o exportador:

1. Usar la versión base y la nueva con archivos de prueba legítimos idénticos y mismos parámetros; registrar versión, resolución de trabajo, espacio de color, ROI, constantes, navegador.
2. Comparar valores procesados/archivos decodificados (dimensiones, canales, alfa y diferencias por píxel); no comparar solo capturas de pantalla ni bytes de un PNG comprimido.
3. Probar entradas uniformes, bordes, muestras pequeñas y valores extremos. Para cambios por bandas, revisar juntas y filtros estructurales.
4. Acordar tolerancia justificada para diferencias esperadas (p. ej. GPU y CPU) antes de aceptar. Si difieren resultados publicados, documentar impacto y versión; no relajar pruebas para encubrirlo.

Los ejemplos sintéticos actuales no son por sí solos un corpus de regresión completo; ampliarlo es una tarea de roadmap.

## Informe de entrega

- Base/commit y rama; alcance.
- Build y suite: número de pruebas aprobadas/total, si se ejecutó RAW, errores.
- Pruebas manuales: qué, dónde, resultado, ejemplos permitidos.
- Comparación con base si procede; diferencias intencionadas y tolerancia.
- Pendientes/no verificado y riesgo. No declarar pruebas ejecutadas cuando solo se inspeccionó código.

Cambios exclusivamente documentales: revisar rutas, coherencia, enlaces y que no cambió código ni versión; no necesitan afirmar que se ejecutó toda la suite.
