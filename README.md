# ArqueoStretch

**Realce de pigmento y microrrelieve en fotografía de arte rupestre, directamente en el navegador.**

👉 **[arqueostretch.vercel.app](https://arqueostretch.vercel.app)**

Herramienta libre para documentación de pinturas y grabados rupestres. Aplica
estiramiento por descorrelación (*decorrelation stretch*) y filtros
estructurales para hacer visibles restos de pigmento que a simple vista se
confunden con el soporte.

**Tus fotos no salen de tu dispositivo.** No hay servidor, no hay cuenta, no hay
subida de archivos: todo el procesamiento ocurre en tu propio navegador. Se
puede instalar y funciona sin conexión, que es lo normal en una cueva.

---

## Índice

- [Para usarlo](#para-usarlo)
  - [Instalarlo en el móvil](#instalarlo-en-el-móvil)
  - [Cómo se usa](#cómo-se-usa)
  - [Qué algoritmo elegir](#qué-algoritmo-elegir)
  - [Resolución: qué ves y qué exportas](#resolución-qué-ves-y-qué-exportas)
  - [Exportación y reproducibilidad](#exportación-y-reproducibilidad)
  - [Anotaciones y distancias](#anotaciones-y-distancias)
  - [Extraer forma (calco)](#extraer-forma-calco)
  - [Coordenadas GPS: leer antes de compartir](#coordenadas-gps-leer-antes-de-compartir)
- [Para modificarlo](#para-modificarlo)
  - [Estructura del proyecto](#estructura-del-proyecto)
  - [Levantarlo en local](#levantarlo-en-local)
  - [Cómo funciona por dentro](#cómo-funciona-por-dentro)
  - [Reglas de diseño](#reglas-de-diseño)
  - [Antes de tocar nada](#antes-de-tocar-nada)
- [Créditos y licencia](#créditos-y-licencia)

---

# Para usarlo

## Instalarlo en el móvil

Se puede usar directamente desde el navegador, pero instalarlo tiene una ventaja
importante para trabajo de campo: **funciona sin cobertura**.

- **Android (Chrome):** menú ⋮ → *Añadir a pantalla de inicio*
- **iPhone (Safari):** botón compartir → *Añadir a pantalla de inicio*

La primera visita descarga la aplicación. A partir de ahí abre y funciona en
modo avión. Cuando vuelvas a tener conexión, se actualiza sola.

## Cómo se usa

**Abrir** y el arrastre al visor aceptan también TIFF y RAW de cámara.
Al ampliar, el minimapa muestra la foto original y enmarca la parte visible.
Pulsa un punto o arrastra el marco para desplazarte. También admite las flechas
del teclado. Desaparece al encajar la foto y queda fuera de las exportaciones.

- **TIFF** clásico por bandas, primera página, gris o RGB, 8 o 16 bits enteros
  sin signo, canales intercalados, con o sin alfa. Admite ambas ordenaciones
  de bytes, orientación, predictor horizontal, LZW, Deflate y PackBits.
  Se asume sRGB. No se convierte el perfil ICC incrustado.
- **RAW** mediante [libraw-wasm](https://github.com/ybouane/LibRaw-Wasm)
  y [LibRaw](https://www.libraw.org/). Se revela el sensor con el balance
  de blancos de la cámara y salida sRGB. La compatibilidad con DNG, CR2,
  CR3, NEF, ARW, RAF y otros depende del modelo y la compresión.
- El motor trabaja en RGB de **8 bits por canal**. Antes de calcular el realce,
  se crea en memoria una copia PNG de trabajo a resolución completa, sin
  metadatos de cámara. Se puede exportar en PNG, TIFF o JPEG. La importación
  admite hasta 100 Mpx y está sujeta a la memoria disponible en el dispositivo.
  Los módulos se sirven desde la propia web y se guardan para uso sin conexión.

**Tutorial** ofrece un recorrido de ocho pasos. Puedes abrir una fotografía
en el primer paso para ver los controles sobre tu propia imagen. El icono
**Información** reúne el tutorial, el enlace a GitHub y la guía de filtros.
El selector de la barra superior cambia el idioma sin recargar la foto.
Puedes elegir español, gallego, portugués de Portugal, catalán, inglés,
francés, italiano o alemán. Las traducciones están incluidas en la web
y se pueden usar sin conexión tras la primera carga.
El idioma y las preferencias de la interfaz se guardan en este navegador.

1. **Abre una fotografía**, arrástrala al visor o usa la cámara.
2. En **Realce**, elige una de las doce miniaturas calculadas en tu dispositivo.
   En móvil, desliza la tira de filtros y pellizca la foto para ampliar.
   Un doble toque amplía o devuelve la foto a su encuadre inicial.
3. Ajusta la intensidad. **Zona de cálculo** permite dibujar un recuadro que
   queda marcado con un borde discontinuo semitransparente hasta pulsar
   **Quitar zona**. En móvil está en **Ajustes**. En escritorio, **Ajustes**
   abre un panel lateral con niveles, histograma y configuraciones.
4. Mantén pulsado **Original** o usa **Dividir** para arrastrar la separación
   entre original y realce. Con ratón en escritorio, **Lupa** revela el filtro
   bajo el cursor sin cambiar la zona de cálculo.
5. En **Comparar** elige dos o cuatro vistas. Cambia el filtro en cada
   desplegable. Las vistas comparten intensidad, niveles, zoom y desplazamiento.
   El mosaico adapta sus filas y columnas a la proporción de la foto y del visor.
   **Usar** lleva ese filtro a Realce para ajustarlo o exportarlo.
6. **Exportar** guarda el realce, el original o ambos. El mosaico es solo de
   consulta. **Calco** sigue siendo experimental y tiene su propia exportación.

La cámara permite ensayar en directo un filtro en el dispositivo. Esta opción
experimental procesa fotogramas de hasta 512 píxeles por lado. Al capturar,
se guarda el fotograma original del vídeo y se vuelve a calcular el realce.
El detalle depende de la resolución de vídeo disponible.

Las miniaturas y los mosaicos usan copias reducidas. Pueden diferir del visor,
especialmente con texturas finas o selecciones pequeñas. Revisa siempre el
resultado en Realce antes de guardarlo.

En **Personalizar** puedes cambiar el tamaño de las muestras, ocultar sus
descripciones y reducir transparencias. En escritorio también puedes mover el
panel a la izquierda, a la derecha o abajo. Las preferencias se guardan en
este navegador. Para probar el diseño anterior, selecciona **Volver a la
interfaz clásica**. Para regresar con la misma foto, pulsa **Volver a la nueva interfaz**.

Arrastra el separador lateral para cambiar el ancho del panel de filtros.
Un doble clic recupera el ancho inicial. **Ajustar al panel** distribuye los doce
filtros en la superficie disponible. **Información** explica cada filtro.

## Qué algoritmo elegir

| Algoritmo | Para qué |
|---|---|
| **YRE** | Rojos muy degradados. El más agresivo con la hematites lavada |
| **YBR** | Rojos en general |
| **YDS** | Uso general y amarillos |
| **YBK** | Negros y carbón desvaído |
| **LAB / LDS / LRE** | Equivalentes en espacio CIELAB. Mejor con sombras marcadas |
| **CRGB** | Matriz fija, sin PCA. Rápido y predecible para rojos |
| **PCA sRGB / YCbCr** | Estiramiento estándar, sin sesgo hacia un color concreto |
| **Diferencia de gaussianas** | Grabados, piqueteados e incisiones. Ignora el color |
| **Máscara de enfoque** | Microtextura y contornos difusos |

> ⚠️ **Los colores del resultado no son reales.** El estiramiento por
> descorrelación produce falso color: sirve para *ver* dónde hay pigmento, no
> para determinar de qué color es. En una publicación, acompaña siempre la
> imagen procesada del original y de los parámetros usados.

## Resolución: qué ves y qué exportas

A la izquierda del zoom, debajo de la foto, puedes consultar las dimensiones, los megapíxeles y el tamaño del archivo. Pulsa el nombre de la calidad para cambiarla ahí mismo o usa **Ajustes → Vista previa**. En pantallas estrechas y en Comparar, abre la ficha con el botón de información de la barra inferior. Si seleccionas **Original** y el dispositivo necesita reducir la imagen, la ficha indica **Reducida** y muestra los píxeles que se están usando.

En escritorio se selecciona **Original** por defecto. **1:1** carga la resolución original si cabe y muestra cada
píxel de la fotografía en un píxel físico de pantalla. Vuelve a pulsar para
encuadrar. El porcentaje de zoom habitual toma como referencia la foto
encajada en el visor. **Vista previa** indica la resolución de trabajo.

**Al exportar en PNG o TIFF se usa la imagen de trabajo entera**, a resolución completa.
El procesamiento por bandas reduce la memoria de trabajo. El tamaño máximo
depende del dispositivo, del navegador y de la memoria disponible.

En el panel **Vista previa** puedes elegir la resolución de trabajo:

| Nivel | Píxeles | Cuándo |
|---|---|---|
| Rápida | 1,2 Mpx | Móviles antiguos, o cuando los controles van lentos |
| Equilibrada | 2,5 Mpx | Por defecto en la mayoría de móviles |
| Alta | 5 Mpx | Ordenador, o móvil potente |
| Alta ampliada | 12 Mpx | Limitar el consumo de memoria |
| Original | Hasta 64 Mpx | Hasta 32 Mpx si el navegador indica menos de 8 GB de RAM. Hasta 12 Mpx en dispositivos táctiles. La GPU puede limitar las dimensiones |

La aplicación elige un valor razonable la primera vez según tu dispositivo, y
recuerda el que pongas tú. La resolución de trabajo no recorta la salida.
Sí puede cambiar la estimación de las constantes y la escala de los filtros
estructurales. Anótala si quieres repetir el análisis.

## Exportación y reproducibilidad

- **PNG** es la opción por defecto, sin pérdidas y con compresión.
- **TIFF** (`.tif`) guarda los mismos valores RGB de 8 bits por canal que el PNG
  de la foto, por bandas y sin compresión. Ocupa unos 3 MB por megapíxel
  (6 MB en comparativa) más la cabecera. Para 24 Mpx son unos 72 o 144 MB.
  El límite del TIFF clásico está por debajo de 4 GiB. La memoria disponible
  puede agotarse antes. La aplicación no reduce la resolución para que quepa.
- **JPEG**: más ligero, pero con pérdidas y con un tope de tamaño impuesto por
  el navegador. Si la imagen no cabe, la aplicación te avisa.
- **Comparativa lado a lado**: original y procesada en un solo archivo.
- **Parámetros (`.json`)**: incluye el algoritmo, la intensidad, los niveles y
  **las constantes exactas que se aplicaron** (medias, matriz 3×3 y límites del
  estiramiento) en los filtros de color. Conserva también la foto original.

**Imagen original** exporta la foto decodificada en su orientación de uso,
antes del realce y los niveles. En RAW es el revelado RGB8 con LibRaw y en
TIFF de 16 bits es la conversión a 8 bits de la primera página. Guarda por
separado el fichero de cámara si necesitas conservar sus muestras o metadatos.
La salida fotográfica es opaca. El TIFF no copia EXIF, GPS, perfil ICC ni
escala física. Las aplicaciones pueden interpretar el color de forma distinta.
La silueta de calco sigue teniendo su propio PNG con transparencia.

Desde 0.17, el apartado `reproducibility` del JSON indica la revisión del
algoritmo, método, vía de entrada y formato de trabajo. En color distingue
constantes calculadas e importadas. En DoG y enfoque registra la ganancia y
los pasos de muestreo en píxeles de la fuente. Para repetirlos selecciona
la misma anchura de vista previa (`image.previewWidth`). Abrir el JSON no
fuerza un cambio de resolución. El campo `output` describe la imagen que
se solicitó junto al JSON, o vale `null` si solo guardaste los parámetros.
La opción «Imagen original» conserva la receta en el JSON sin aplicarla a la foto.

Para documentar una intervención, guarda el realce y los parámetros con el
mismo nombre. Comprueba ambas descargas si el navegador pide permiso para
guardar varios archivos. Conserva la fuente aparte y revisa sus metadatos
antes de compartirla. El JSON omite el nombre del archivo. Solo incluye las
coordenadas si activas la opción de GPS.

Para recuperar el realce, abre primero la misma fotografía y después el JSON.
Para reabrir un TIFF rigen los límites del importador, incluso en comparativas
(100 Mpx y hasta 65 535 píxeles por eje).
La aplicación comprueba las dimensiones del análisis, pero dos fotos distintas pueden medir
lo mismo. Reutiliza las constantes guardadas y adapta la zona de cálculo al
tamaño de la vista previa. Si el archivo carece de constantes, vuelve a
calcularlas. Cambiar la intensidad, el filtro o la selección inicia un cálculo
nuevo. La decodificación de la imagen y los cambios de algoritmo entre
versiones pueden afectar al resultado.

El JSON guarda el realce. Para documentar el calco conserva por separado las
zonas de entrenamiento, el mapa y los parámetros de corte y limpieza.

También puedes generar un **código de configuración** (`ASW1:…`) para pasar los
mismos ajustes a otra persona por mensaje, y guardar configuraciones con nombre
en tu navegador.

## Anotaciones y distancias

En **Realce**, abre el botón del lápiz en la esquina superior izquierda de
la foto. Está también en la interfaz clásica. Amplía y desplaza la foto
antes de elegir una herramienta.

1. Pulsa **Punto** y toca la foto, o elige **Zona** y arrastra entre dos
   esquinas. Con **Medir** arrastra entre los dos extremos del segmento.
   Con teclado, mueve el cursor con las flechas (Mayús avanza diez píxeles)
   y pulsa Intro para fijar cada extremo. Escape cancela el trazado.
2. Escribe una observación junto al número de la marca. Puedes corregir el
   texto, ocultar toda la capa o deshacer el último borrado. Se admiten hasta
   500 marcas y 160 caracteres por etiqueta. Las etiquetas largas se abrevian
   en la imagen. Se conserva el texto completo en el JSON y el título SVG.
3. Guarda **Parámetros y anotaciones (.json)** antes de abrir otra foto o
   cerrar la aplicación. La capa se mantiene en memoria. Para recuperarla,
   abre la misma foto e importa el JSON. Comprueba visualmente la coincidencia
   de la foto aunque las dimensiones concuerden.

Las distancias son longitudes en **píxeles de la foto orientada a resolución
completa**, incluso en una vista reducida. La lectura se redondea a dos
decimales y no indica la precisión de la observación. No se infieren
dimensiones físicas de la cámara ni se corrige la perspectiva. Las zonas
anotadas no intervienen en el cálculo del realce ni en las muestras del calco.

| Salida | Qué contiene |
|---|---|
| PNG, JPEG o TIFF habituales | La fotografía elegida, sin anotaciones |
| JSON habitual | Parámetros. Marca «Incluir anotaciones en el JSON» para añadir la capa |
| Capa SVG | Marcas y textos sobre fondo transparente, sin fotografía |
| Realce con capa SVG | El PNG realzado a resolución completa y las marcas vectoriales en un solo SVG |

El SVG compuesto puede ocupar bastante memoria. Para conservar una copia
editable en ArqueoStretch guarda el JSON y la fuente por separado. Revisa
los textos antes de compartirlos, incluso si ocultaste la capa en el visor.
La casilla de GPS también se aplica al JSON guardado desde Anotaciones.

## Extraer forma (calco)

En **Extraer forma**, marca varios ejemplos de pintura y de soporte. Incluye
la variación de iluminación y textura que observes en cada clase. Evita mezclar
ambas en el mismo recuadro. Para trazos finos, amplía la foto y elige
**Pincel**. Ajusta el diámetro en píxeles de la vista previa y pulsa
**Marcar pintura** o **Marcar soporte**. Un trazo que vuelve sobre sí mismo
cuenta cada píxel una sola vez. Las muestras distintas se acumulan igual que
los rectángulos. Puedes deshacer la última muestra, ocultar las marcas y ajustar
la opacidad del mapa sin modificar las probabilidades.

1. **Calcular clasificación.** Por defecto, el clasificador supervisado estima una distribución
   gaussiana para cada clase a partir de las muestras RGB de la vista previa
   original. Las muestras son independientes del filtro de realce y de su zona
   de cálculo. El modelo compara las verosimilitudes de cada píxel suponiendo
   igual probabilidad inicial para las dos clases. Si añades o borras muestras,
   se retira el mapa anterior. Vuelve a pulsar **Calcular clasificación** con
   muestras de ambas clases para poder exportar el calco actualizado.
2. **Mapa de probabilidad.** El resultado expresa el parecido relativo con las
   muestras. Un valor alto por sí solo no demuestra que haya pigmento. El
   indicador de ambigüedad cuenta los valores entre 0,35 y 0,65. Desde la
   versión 0.11, si la distancia de Mahalanobis supera 4 en todos los perfiles,
   el píxel queda **sin clasificar**. Es un criterio heurístico. Estos píxeles
   aparecen en gris en el PNG del mapa y quedan fuera de la silueta y el
   contorno incluso con el umbral mínimo. Revisa las muestras si faltan tonos.
3. **Umbral de corte.** Se incluyen los píxeles clasificados que alcanzan el
   umbral. La limpieza opcional aplica una apertura morfológica a la máscara.
   Los nombres de la silueta y del SVG indican el umbral y, si corresponde,
   el radio de limpieza en píxeles de la vista previa.
4. **Exportaciones automáticas**
   - **Mapa de probabilidad (`.png`)**, a resolución completa.
   - **Silueta recortada (`.png`)**, con fondo transparente fuera del umbral.
   - **Contorno vectorial (`.svg`)**, trazado con *marching squares* sobre la
     vista previa —no hace falta precisión submilimétrica para un calco de
     referencia—. Si necesitas más detalle, sube la resolución de trabajo en
     el panel **Vista previa** y vuelve a calcular la clasificación antes de
     exportar el contorno.

### Soporte multicolor (experimental)

Si el mapa incluye demasiada roca, activa **Soporte multicolor** y marca por
separado cada tono que quieras representar. Por ejemplo, haz una pincelada en
la roca iluminada, otra en la sombra y otra sobre la roca rojiza que se coló en
el calco. Evita cruzar dos tonos con la misma pincelada. Repite **Calcular
clasificación** y compara con el método clásico sin cambiar las marcas ni el umbral.

Cada marca de soporte, ya sea un rectángulo o una pincelada, necesita al menos
9 píxeles de la vista. Se estima un perfil RGB por marca y se promedian sus
densidades con el mismo peso. Repetir un tono con varias marcas aumenta su peso.
Las muestras de pintura siguen agrupadas. Con una sola muestra de soporte se
mantiene el cálculo clásico. La opción se desactiva al abrir otra foto.

Una mejor separación del soporte puede excluir parte de la pintura. Comprueba
los trazos débiles sobre el original. Si las distribuciones RGB de roca y pintura
coinciden, este método no puede distinguirlas por ubicación o textura. El coste
por píxel aumenta con el número de marcas de roca. Las exportaciones del modo
multicolor añaden al nombre el número de perfiles, por ejemplo `_multicolor4`.

### Revisión manual

Después de calcular, **Delimitar figura** restringe la revisión a un rectángulo.
Si marcas otro, sustituye al anterior. Usa **Añadir** para incluir zonas a mano
y **Borrar** para excluirlas. En el visor las adiciones se distinguen en ámbar.
Puedes deshacer cada retoque y alternar **Ver calco revisado** para comparar.

**Calco revisado (.png)** guarda una copia a resolución original sobre fondo
transparente. Los retoques se aplican después del umbral y la limpieza y el
rectángulo limita el resultado final. El PNG conserva los colores de la foto.
El mapa, la silueta automática y el SVG se exportan siempre sin retoques.
Si añades manualmente una zona sin clasificar, esa decisión forma parte de
tu interpretación. Guarda ambas versiones para documentar la diferencia.

Los trazos y retoques se mantienen durante la sesión con la misma foto.
Al cambiar de resolución, vuelve a calcular con las muestras conservadas.
El JSON de parámetros aún no guarda las muestras ni los retoques. Descarga
el PNG antes de cambiar de imagen o cerrar la pestaña.

## Coordenadas GPS: leer antes de compartir

Si activas la casilla, las coordenadas se guardan **solo dentro del `.json`**,
nunca en un servidor. Puedes elegir la precisión: exacta (~1 m), reducida
(~100 m, por defecto) o aproximada (~1 km).

> ⚠️ **La localización precisa de arte rupestre sin catalogar es información
> sensible frente al expolio.** Para material que vaya a salir del equipo de
> trabajo, usa precisión reducida o desactiva las coordenadas.

---

# Para modificarlo

Para contribuir o continuar con otro agente de IA, consulta [AGENTS.md](AGENTS.md),
[el roadmap](ROADMAP.md), [el mapa técnico](ARCHITECTURE.md),
[las pruebas](TESTING.md), [la guía de contribución](CONTRIBUTING.md) y
[el historial de cambios](CHANGELOG.md).

La web es estática. El despliegue copia el módulo de revelado RAW y sus avisos desde npm.

## Estructura del proyecto

| Archivo | Qué contiene |
|---|---|
| `index.html` | Estructura de la página y el juego de iconos SVG |
| `styles.css` | Todos los estilos, con las variables de diseño al principio |
| `studio.css`, `js/studio.js`, `js/refine.js` | Distribución adaptable, paneles, división y lupa |
| `js/guide.js`, `js/language.js`, `js/translations.js` | Tutorial guiado y traducciones locales |
| `js/layout.js` | Distribución del mosaico según el tamaño de la foto y del visor |
| `js/proofs.js`, `worker/proofs.js` | Miniaturas, mosaico sincronizado y cálculo de vistas reducidas |
| `version.js` | Fuente única de `APP_VERSION`. La leen `app.js` y `sw.js` |
| `app.js` | Punto de entrada (`<script type="module">`): arranca `UIController` y registra el service worker. La interfaz vive en `js/` |
| `js/ui-controller.js` | Controlador principal: presets, modos, eventos, pipeline de carga de imagen |
| `js/processing-controller.js` | Coordinación con `worker.js` (mensajes, cola, exportación) |
| `js/analysis-parameters.js` | Validación de constantes del JSON y ajuste de la selección a la vista previa |
| `js/annotations.js`, `js/annotation-layer.js` | Editor, geometría, validación y exportación vectorial de observaciones |
| `js/export-manager.js` | Exportación de PNG/TIFF/JPEG y parámetros JSON |
| `js/shape-extractor.js` | Interfaz de extracción de forma: mapa de calor, umbral, contorno SVG |
| `js/webgl-pipeline.js` | Shaders WebGL2 de la previsualización en vivo |
| `js/roi-selector.js`, `js/training-marker.js`, `js/zoom-controller.js` | Gestos sobre el visor: zona de cálculo, zonas de entrenamiento, zoom/paneo |
| `js/favorites-manager.js`, `js/gps-manager.js`, `js/camera-controller.js`, `js/histogram-controller.js`, `js/resizer-controller.js`, `js/image-loader.js` | Un controlador por función, cada uno en su archivo |
| `js/dialog.js`, `js/toast.js`, `js/dom.js`, `js/sliders.js`, `js/intensity-scale.js`, `js/filters.js` | Utilidades compartidas sin estado de aplicación |
| `worker.js` | Punto de entrada del Worker (`{ type: 'module' }`): despacha los mensajes y dirige la exportación por bandas. Importa las matemáticas de `worker/` |
| `worker/linalg.js` | Descomposición de Jacobi (autovalores/autovectores 3×3) |
| `worker/color-space.js` | Modos de color (YUV, YXX, LAB), tablas de consulta y `forwardPixel`/`inversePixel` |
| `worker/stretch.js` | Muestreo, cálculo de constantes (PCA sobre la covarianza), límites por percentiles, niveles y aplicación a píxeles |
| `worker/shape-classifier.js` | Clasificador pintura/soporte (máxima verosimilitud gaussiana) |
| `worker/morphology.js` | Apertura morfológica para limpiar la máscara de forma |
| `worker/structural-filters.js` | Diferencia de gaussianas y máscara de enfoque |
| `worker/png-writer.js` | CRC32, chunks PNG, filtro Paeth y `PngWriter` |
| `worker/tiff-writer.js` | Directorio TIFF clásico y bandas RGB8 sin compresión |
| `sw.js` | Service worker: funcionamiento sin conexión |
| `manifest.json` | Datos para instalarla como aplicación |
| `favicon.svg`, `icon-*.png` | Iconos |

**`app.js`, `styles.css`, `sw.js`, `version.js` y `worker.js` van en la raíz;
la interfaz vive en `js/` y las matemáticas del worker en `worker/`, ambas
importadas con `import` nativo (sin build).** Si mueves cualquiera de estos
archivos, hay que actualizar las rutas en `index.html`, `sw.js` y en los
`import` de `app.js`, `js/*.js`, `worker.js` y `worker/*.js` entre sí.

## Levantarlo en local

**No funciona abriendo `index.html` con doble clic.** Los navegadores bloquean
los *web workers* y el acceso a la cámara en páginas servidas por `file://`. La
aplicación lo detecta y te lo dice, pero conviene saberlo.

Para incluir RAW, instala Node y Python y ejecuta desde la raíz:

```bash
npm install
npm run build
python3 server.py
```

Para editar sin RAW basta con servir la carpeta directamente. El módulo
WebAssembly de RAW necesita aislamiento entre orígenes (COOP y COEP).

```bash
python3 -m http.server 8000
```

Y entra en `http://localhost:8000`. Cualquier otro servidor estático vale
igual (`npx serve`, `php -S`, la extensión Live Server de VS Code…).

### Despliegue

El repositorio está conectado a Vercel: **cada cambio en `main` despliega
automáticamente** en [arqueostretch.vercel.app](https://arqueostretch.vercel.app).
Vercel sirve `dist/` con los encabezados COOP y COEP de `vercel.json`.

Si actualizas archivos y no ves los cambios, es el service worker sirviendo la
versión en caché. Sube `APP_VERSION` en `version.js` (por ejemplo de `0.8` a
`0.9`) para forzar la actualización: `sw.js` deriva `CACHE_NAME` de ese mismo
valor, así que ya no hay que tocar dos sitios por separado.

### Tests

Con el servidor local en marcha, abre `http://localhost:8000/tests.html`.
Las pruebas comprueban las funciones matemáticas, la lectura del JSON y
la clasificación con muestras sintéticas. También envían trabajos al worker
real, decodifican los PNG y verifican los canales de color y transparencia
con y sin limpieza. No requieren dependencias adicionales.

### Requisitos del navegador

Hace falta **WebGL2**: Chrome, Firefox y Edge modernos, y Safari 15 o superior
(iOS 15+, de 2021). Si no está disponible, la aplicación lo dice con un mensaje
claro en vez de quedarse en negro.

## Cómo funciona por dentro

La idea central, y de la que salen casi todas las decisiones de arquitectura:

> El estiramiento por descorrelación es, para cada píxel, `salida = M · (entrada − media) + media`,
> donde `M` es una matriz 3×3 y `media` un vector, ambos calculados a partir de
> las estadísticas de la imagen. **Una vez conocidas esas constantes, cada píxel
> es independiente de los demás.**

De ahí:

1. **No hacen falta buffers intermedios.** Se lee un píxel, se transforma y se
   escribe. El worker no reserva ningún array del tamaño de la imagen.
2. **La imagen se puede procesar por bandas horizontales**, una cada vez, con
   memoria constante. Eso es lo que permite exportar 100 Mpx sin ahogarse.
3. **Las constantes se estiman en la vista previa y se reutilizan en la
   exportación.** El muestreo depende de la resolución de trabajo y la zona
   elegida. Guardar la matriz evita repetir esa estimación al abrir el JSON.

Los filtros estructurales (diferencia de gaussianas y máscara de enfoque) sí
dependen de los píxeles vecinos, así que las bandas se leen con un margen
vertical que se descarta después. Sus radios se escalan con la relación entre la
previsualización y el original; si no, el efecto saldría mucho más fino en la
exportación que en pantalla.

Desde 0.16.3, el visor, las miniaturas y la exportación estructural usan el
mismo cálculo de luminancia. El enfoque suma a cada canal el mismo detalle
de luminancia. DoG genera una escala de grises. Ambos redondean a 8 bits
antes de aplicar los niveles, como en la exportación de 0.16.2. El cálculo
se ejecuta en segundo plano y puede tardar al cambiar de filtro en una
foto grande. Los ajustes de niveles siguen siendo interactivos en WebGL2.

Para comprobar la coincidencia píxel a píxel, usa el PNG procesado y una vista
con las mismas dimensiones que la fuente. Una miniatura o vista reducida
trabaja con píxeles remuestreados. El JPEG añade compresión con pérdida.

En Calco, al modificar el umbral o el radio con la limpieza activada se
oculta la capa anterior hasta que termina la nueva máscara. El botón de SVG
se habilita cuando ya puede trazar esa máscara. El contorno sigue teniendo
la resolución de trabajo y la silueta PNG se calcula a resolución completa.

### El PNG está escrito a mano

`worker/png-writer.js` genera el PNG byte a byte: firma, `IHDR`, bloques
`IDAT` comprimidos con `CompressionStream('deflate')`, filtro Paeth y `IEND`,
con CRC32 propio.

No es por gusto. **El elemento `<canvas>` es lo que impone el techo de tamaño en
los navegadores**: Safari en iOS estuvo casi diez años limitado a 16,7 millones
de píxeles, y en iOS 18 subió a 67 millones. Sin canvas de por medio, ese techo
desaparece. El JPEG no se puede escribir a mano de forma razonable (DCT,
cuantización, Huffman), así que sigue pasando por el canvas y hereda su límite.

### Dónde está cada cosa

- **Añadir un algoritmo de color**: `spaceParams`, `forwardPixel` e
  `inversePixel` en `worker/color-space.js`, más la lista `VALID_FILTERS` en
  `js/filters.js` y la opción en el `<select id="filterSelect">` de
  `index.html`.
- **Añadir un preset**: `presetOrder` y `presets` en `js/ui-controller.js`.
  Cada uno lleva `swatch` con el color de la muestra.
- **Cambiar la resolución de trabajo**: `QUALITY_LEVELS` en
  `js/ui-controller.js`.
- **Cambiar colores, tamaños o espaciado**: variables CSS al principio de
  `styles.css`.
- **Tocar la extracción de forma**: `computeShapeConstants` y
  `pigmentProbability` en `worker/shape-classifier.js` entrenan el
  clasificador de máxima verosimilitud y calculan la probabilidad por
  píxel; `applyShapeProbability` y `applyShapeSilhouette` (mismo archivo)
  generan las imágenes de salida, y `morphologicalOpen` en
  `worker/morphology.js` limpia la máscara. El controlador `ShapeExtractor`
  en `js/shape-extractor.js` coordina la interfaz, dibuja el mapa de calor y
  traza el contorno vectorial (`traceContourSvg`, *marching squares*) en el
  propio navegador.

## Reglas de diseño

Si vas a tocar el aspecto, estas reglas están ahí por un motivo:

- **El cromo es desaturado a propósito.** Una interfaz con color altera la
  percepción del pigmento que se está analizando. Es la razón por la que
  Lightroom y Capture One son grises. El color solo aparece donde el color es un
  dato: las muestras de pigmento de los presets.
- **El color de acento procede del icono original** (`#B02A2A`). La superficie
  de la foto conserva un fondo neutro.
- **La imagen no lleva marco.** Ni borde, ni sombra, ni esquinas redondeadas.
- **Mayúsculas y espaciado de letras: solo en la familia monoespaciada**, que es
  la de etiquetas y lecturas numéricas.
- **Sin emojis.** Se dibujan distinto en cada sistema y compiten cromáticamente
  con la foto. Los iconos son SVG de trazo 1,6 dentro del bloque `<defs>` de
  `index.html`.

## Antes de tocar nada

Dos avisos de sitios donde es fácil romper algo sin darse cuenta:

**El orden del CSS importa en las reglas de modo.** La sección 23 de
`styles.css` (las anulaciones de pantalla limpia) va al final *a propósito*: hay
selectores de la sección 19 con la misma especificidad y también con
`!important`, y en un empate gana el que aparece después. Está explicado en un
comentario ahí mismo.

**Cambiar la aritmética del worker cambia resultados ya publicados.** Las
conversiones de `worker.js` incluyen redondeos que parecen sobrantes pero no lo
son: mantienen la compatibilidad con los códigos de configuración y los `.json`
exportados por versiones anteriores. Si modificas ahí, corre `tests.html` y
compara la salida píxel a píxel contra la versión previa antes de subirlo.

---

# Créditos y licencia

El método y los espacios de color provienen de la investigación de
**Jon Harman, Ph.D.**, autor de [DStretch®](https://www.dstretch.com/), que
adaptó el estiramiento por descorrelación al arte rupestre. ArqueoStretch es una
implementación independiente para navegador, no afiliada a DStretch.

El planteamiento de la extracción de forma como probabilidad, en vez de como
calco binario, sigue el argumento de:

> Cerrillo Cuenca, E. (2024). "Las técnicas de realce digital en pinturas
> prehistóricas. Elementos para un debate". *Cuadernos de Prehistoria y
> Arqueología de la Universidad de Granada*, 34, 31-48.

Si usas la herramienta en un trabajo publicado, cita el trabajo original.
