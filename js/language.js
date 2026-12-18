// Las claves de la interfaz están en castellano. El idioma se aplica al texto
// visible sin regenerar controles, imágenes, opciones guardadas ni eventos.
const english = {
    "Realce de pigmento y microrrelieve en fotografía de arte rupestre": "Enhance pigment and surface detail in rock art photographs",
    "Volver a la nueva interfaz": "Back to the new interface",
    "Realce": "Enhance",
    "Extracción de figuras": "Shape extraction",
    "Profesional": "Advanced",
    "Pantalla limpia": "Hide controls",
    "Iniciando": "Starting",
    "archivo": "file",
    "Mantén pulsado para comparar con el original": "Hold to compare with the original",
    "Usar la cámara": "Use camera",
    "Abrir imagen": "Open image",
    "Pigmento buscado": "Target pigment",
    "Cada muestra corresponde a la familia de color a la que se ajusta el realce.": "Each swatch represents the colour family targeted by the enhancement.",
    "Elegir de la lista": "Choose from list",
    "Configuraciones guardadas": "Saved settings",
    "Procesado": "Processing",
    "Algoritmo": "Algorithm",
    "YDS — General y amarillos (YXX)": "YDS — General and yellows (YXX)",
    "YBR — Rojos (YXX)": "YBR — Reds (YXX)",
    "YBK — Negros (YXX)": "YBK — Blacks (YXX)",
    "YRE — Rojos muy degradados (YXX)": "YRE — Highly faded reds (YXX)",
    "LAB — General y sombras (LXX)": "LAB — General and shadows (LXX)",
    "LDS — Amarillos (LXX)": "LDS — Yellows (LXX)",
    "LRE — Rojos tenues (LXX)": "LRE — Faint reds (LXX)",
    "CRGB — Matriz fija rápida para rojos": "CRGB — Fast fixed matrix for reds",
    "PCA sobre sRGB lineal": "PCA on linear sRGB",
    "PCA sobre YCbCr (BT.601)": "PCA on YCbCr (BT.601)",
    "Diferencia de gaussianas (microrrelieve)": "Difference of Gaussians (relief)",
    "Máscara de enfoque (microtextura)": "Unsharp mask (microtexture)",
    "Intensidad": "Intensity",
    "Cuánto se amplifican las diferencias cromáticas encontradas.": "How strongly colour differences are amplified.",
    "Zona de cálculo": "Sample area",
    "Dibuja un recuadro sobre la pintura para ajustar el color a esa zona. Los píxeles quemados y los completamente negros se descartan solos.": "Draw a rectangle over the paint to adjust the colours to that area. Clipped highlights and pure black pixels are excluded.",
    "Dibujar": "Draw",
    "Quitar": "Remove",
    "Usar la zona para calcular el color": "Use this area for colour calculations",
    "Niveles": "Levels",
    "Negros": "Blacks",
    "Blancos": "Whites",
    "Vista previa": "Preview",
    "Resolución de trabajo": "Working resolution",
    "Rápida — 1,2 Mpx": "Fast — 1.2 MP",
    "Equilibrada — 2,5 Mpx": "Balanced — 2.5 MP",
    "Alta — 5 Mpx": "High — 5 MP",
    "Alta ampliada — 12 Mpx": "Extra high — 12 MP",
    "Original · hasta 64 Mpx": "Original · up to 64 MP",
    "Original · hasta 32 Mpx": "Original · up to 32 MP",
    "La vista original depende del límite de la tarjeta gráfica. Las vistas reducidas pueden cambiar la estimación del realce. El PNG se calcula sobre la foto completa.": "Full resolution depends on your graphics hardware. Reduced previews can affect the colour calculation. PNG export uses the full photo.",
    "Luminancia": "Luminance",
    "Muestra del visor": "Viewer sample",
    "La media indica el brillo de la imagen. σ mide cuánto varía ese brillo. Mín. y máx. van de negro (0) a blanco (255).": "Mean indicates average brightness. σ measures how much it varies. Min and max range from black (0) to white (255).",
    "MEDIA": "MEAN",
    "MÍN": "MIN",
    "MÁX": "MAX",
    "Exportar": "Export",
    "Nombre del proyecto": "Project name",
    "Contenido": "Contents",
    "Imagen procesada": "Processed image",
    "Imagen original": "Original image",
    "Comparativa lado a lado": "Side by side",
    "Formato": "Format",
    "PNG sin pérdidas": "Lossless PNG",
    "JPEG al 98 %": "JPEG at 98%",
    "Imagen (.png o .jpg)": "Image (.png or .jpg)",
    "Parámetros de procesado (.json)": "Processing settings (.json)",
    "Coordenadas GPS, dentro del .json": "Include GPS coordinates in .json",
    "Precisión": "Precision",
    "Exacta, ~1 m": "Exact, ~1 m",
    "Reducida, ~100 m": "Reduced, ~100 m",
    "Aproximada, ~1 km": "Approximate, ~1 km",
    "La localización precisa de arte rupestre sin catalogar es información sensible frente al expolio. No publiques archivos con coordenadas exactas de yacimientos sin publicar.": "Precise rock art locations can put sites at risk of looting. Avoid publishing exact coordinates of undocumented sites.",
    "Sin coordenadas": "No coordinates",
    "Copiar coordenadas": "Copy coordinates",
    "Configuraciones": "Presets",
    "Guardar": "Save",
    "Exportar todas": "Export all",
    "Importar": "Import",
    "Código para compartir": "Share code",
    "Copia estos ajustes exactos para pasárselos a otra persona o a otro dispositivo.": "Copy these exact settings to share them with someone else or use them on another device.",
    "Generar": "Generate",
    "Aplicar": "Apply",
    "Copiar código": "Copy code",
    "Cargar parámetros desde un archivo": "Load settings from a file",
    "Abrir un .json de parámetros": "Open a settings .json file",
    "Referencia": "Information",
    "Cómo funciona cada algoritmo": "How each algorithm works",
    "Manual técnico": "Technical guide",
    "Familia YXX — YDS, YBR, YBK, YRE": "YXX family — YDS, YBR, YBK, YRE",
    "Qué hace": "How it works",
    "Separa la luminancia con la fórmula estándar de luma y calcula dos ejes de crominancia ponderados a partir de ella. Sobre esos ejes se calculan luego los autovectores de covarianza y se aplica el estiramiento, igual que en el resto de algoritmos salvo CRGB. Cada variante cambia solo los pesos: YDS usa pesos neutros, YBR refuerza el eje ligado al rojo, YBK amplifica el eje del carbón, y YRE lleva el peso de la luminancia mucho más alto para exagerar rojos casi lavados.": "Separates brightness using a standard luma formula and computes two weighted chrominance axes. It then finds the covariance eigenvectors and stretches the result. YDS uses neutral weights, YBR emphasises red, YBK targets charcoal, and YRE gives luminance more weight to bring out very faint reds.",
    "Para qué sirve": "Best for",
    "YDS es el general y para amarillos. YBR, para rojos en general. YBK, para negros y carbón desvaído. YRE es el más agresivo con la hematites muy degradada.": "YDS for general use and yellows, YBR for reds, YBK for blacks and faded charcoal. YRE produces the strongest enhancement of faded haematite.",
    "Límites": "Limitations",
    "Cuanto más agresiva la ponderación (sobre todo en YRE), más se amplifica también el ruido cromático en zonas sin pigmento.": "Stronger weighting, especially in YRE, also amplifies colour noise in areas without pigment.",
    "Familia LAB — LAB, LDS, LRE": "LAB family — LAB, LDS, LRE",
    "Convierte cada píxel a CIELAB pasando por XYZ, y aplica el mismo estiramiento por descorrelación sobre los canales a* y b*, con matices distintos por variante.": "Converts pixels to CIELAB via XYZ and applies a variant of decorrelation stretching to the a* and b* channels.",
    "Son los equivalentes en espacio CIELAB de la familia YXX. Al separar mejor la luminosidad de la crominancia, funcionan mejor con sombras marcadas o iluminación solar irregular. LDS se ajusta a amarillos, LRE a rojos tenues.": "These CIELAB counterparts to YXX separate lightness from colour, which helps with strong shadows and uneven sunlight. LDS targets yellows and LRE targets faint reds.",
    "LRE es muy sensible: la aplicación reduce internamente su intensidad efectiva a la mitad para que no se sature de inmediato.": "LRE is very sensitive. The app halves its effective intensity to avoid immediate saturation.",
    "A diferencia de todos los demás, no calcula covarianza ni autovectores a partir de la imagen: aplica directamente una matriz 3×3 fija (heredada de DStretch) sobre los canales R, G y B.": "Applies a fixed 3×3 matrix from DStretch directly to RGB channels without calculating covariance or eigenvectors from the image.",
    "Resultado rápido y predecible para rojos, sin depender de las estadísticas de cada foto en concreto.": "Fast, predictable enhancement of reds, independent of individual photo statistics.",
    "Al ser una matriz fija, no se adapta a la escena: en fotos poco corrientes puede rendir peor que un algoritmo con PCA.": "The fixed matrix cannot adapt to the scene and may perform worse than PCA on unusual photos.",
    "Calcula los autovectores de la matriz de covarianza directamente en los canales RGB, descorrelaciona la información espectral y aplica un estiramiento lineal extremo.": "Computes covariance eigenvectors directly in RGB channels, decorrelates spectral information and applies a strong linear stretch.",
    "Estiramiento estándar sin sesgo hacia ningún color concreto; separa restos de pigmento muy degradado del soporte de roca.": "General enhancement without a colour bias. Can separate faint traces of pigment from the rock.",
    "Los colores resultantes son abstractos y no representan tonalidades reales. Amplifica también el ruido cromático.": "Resulting colours do not represent real hues. Colour noise is also amplified.",
    "PCA sobre YCbCr": "PCA on YCbCr",
    "Aísla la luminancia antes de procesar la varianza, que se calcula solo sobre las componentes de crominancia (Cb, Cr), siguiendo BT.601.": "Separates luminance and computes variance only on chrominance channels (Cb and Cr) using BT.601.",
    "Distinguir trazos superpuestos, y trabajar en abrigos con iluminación solar muy irregular.": "Distinguishing overlapping strokes and working in rock shelters with uneven sunlight.",
    "Diferencia de gaussianas": "Difference of Gaussians",
    "Filtro de paso de banda sobre la luminancia: resta dos versiones desenfocadas de la imagen con radios distintos. No usa color en absoluto.": "A luminance band-pass filter. It subtracts two blurred versions of the image with different radii and ignores colour.",
    "Delimitar la forma de grabados someros, piqueteados e incisiones en microrrelieve.": "Outlining shallow engravings, pecking and incised marks.",
    "Máscara de enfoque": "Unsharp mask",
    "Enfoque clásico por máscara: suma a cada canal de color la diferencia entre el píxel original y una versión desenfocada, en vez de restar dos difuminados de la luminancia como hace la diferencia de gaussianas.": "Adds the difference between the source and a blurred copy to each colour channel. Difference of Gaussians instead subtracts two blurred luminance images.",
    "Sacar microtextura y contornos difusos manteniendo el color de la foto, útil con piqueteados poco marcados.": "Bringing out fine textures and faint outlines while preserving colour, especially for shallow pecking.",
    "Al operar sobre color y no solo sobre luminancia, en zonas de alto contraste cromático puede generar halos.": "May produce halos where colour contrast is high.",
    "Extraer forma (calco)": "Shape extraction (tracing)",
    "Clasificador supervisado de máxima verosimilitud (Montero Ruiz et al., 1998; Rogerio-Candelera & Élez Villar, Altamira): marcas zonas de pintura y de soporte que conoces con certeza, se modela cada clase como una gaussiana en RGB, y cada píxel se clasifica según a cuál de las dos se parece más. El modelo devuelve una probabilidad relativa entre 0 y 1. Los colores a más de 4 unidades de distancia de Mahalanobis de ambas clases quedan sin clasificar.": "A supervised maximum likelihood classifier (Montero Ruiz et al., 1998 and Rogerio-Candelera & Élez Villar, Altamira). Mark known paint and rock areas. Each class is modelled as a Gaussian in RGB and each pixel receives a relative probability from 0 to 1. Colours more than 4 Mahalanobis units from both classes remain unclassified.",
    "Mapa de probabilidad para publicar junto al calco, silueta recortada con fondo transparente, y contorno vectorial en SVG para pasar a un programa de vectores.": "A probability map to accompany a tracing, a silhouette with a transparent background or an SVG outline for vector editing.",
    "Un calco binario simplifica algo que casi nunca tiene una frontera nítida: ninguna técnica de decorrelación elimina el ruido del todo (Cerrillo Cuenca, 2024). El umbral de corte es una decisión de quien exporta. La calidad depende de las zonas marcadas: si son pocas, pequeñas o poco representativas de la variación real de la foto, la clasificación se resiente — añade más zonas antes de desconfiar del método.": "Binary outlines simplify uncertain boundaries. Decorrelation cannot eliminate all noise (Cerrillo Cuenca, 2024). You choose the threshold. Accuracy depends on representative samples, so add examples of different tones and lighting before drawing conclusions.",
    "Zona de cálculo e intensidad": "Sample area and intensity",
    "La zona restringe el cálculo de medias y covarianza a un subconjunto de píxeles, descartando los quemados y los negros puros para que no sesguen la matriz.": "Restricts the calculation of means and covariance to the selected pixels, excluding clipped highlights and pure blacks to avoid bias.",
    "Dibujar el recuadro solo sobre la pintura ajusta el realce a esos colores en vez de al conjunto de la roca. La intensidad va de 0 a 100 % y equivale a un rango distinto en cada algoritmo, para que el mando responda igual en todos.": "Drawing around the paint adapts the enhancement to its colours. Intensity ranges from 0 to 100% and maps to a different scale for each algorithm.",
    "Créditos": "Credits",
    "El método y los espacios de color provienen de la investigación de Jon Harman en DStretch®.": "The method and colour spaces are based on Jon Harman’s research for DStretch®.",
    "— autor de la adaptación del estiramiento por descorrelación al arte rupestre.": "— adapted decorrelation stretching for rock art.",
    "Extraer forma": "Extract shape",
    "Marca ejemplos de pintura y de soporte. Los colores alejados de ambas muestras quedan sin clasificar y aparecen en gris en el mapa PNG. Elige el umbral para la silueta y el contorno.": "Mark examples of paint and rock. Colours far from both samples remain unclassified and appear grey in the PNG map. Choose a threshold for the silhouette and outline.",
    "Entrenamiento por zonas": "Training areas",
    "Marca varias zonas pequeñas y representativas de cada clase arrastrando sobre la imagen, como al dibujar la zona de cálculo. Cuantas más zonas y más representativas de la variación real (sombras, distintos tonos de roca, distintos grosores de pigmento), mejor separa el clasificador.": "Drag to mark several small areas of each class, as you would for a sample area. Include shadows, varying rock tones and different pigment thicknesses for better separation.",
    "Marcar pintura": "Mark paint",
    "Marcar soporte": "Mark rock",
    "PINTURA": "PAINT",
    "0 zonas": "0 areas",
    "SOPORTE": "ROCK",
    "Borrar zonas marcadas": "Clear marked areas",
    "Calcular clasificación": "Run classification",
    "Todavía no se ha calculado ninguna clasificación para esta imagen.": "This image has not been classified yet.",
    "Ver mapa de probabilidad sobre la imagen": "Overlay probability map on image",
    "Umbral de corte": "Threshold",
    "Se incluyen los píxeles clasificados que alcanzan el umbral. La probabilidad mide parecido con tus muestras y no confirma la presencia de pigmento.": "Includes classified pixels at or above the threshold. Probability measures similarity to your samples and does not confirm the presence of pigment.",
    "Limpieza morfológica (quitar motas sueltas)": "Morphological cleaning (remove speckles)",
    "Textura y grietas de la roca a veces caen puntualmente del lado \"pintura\" del clasificador, repartidas por toda la imagen. Esta limpieza aplica una apertura morfológica sobre la máscara ya recortada por el umbral: quita motas aisladas de pocos píxeles sin encoger de forma apreciable el contorno de una figura de tamaño normal.": "Rock textures and cracks may be classified as paint. Morphological opening removes isolated spots of a few pixels from the thresholded mask while preserving most of the outline of larger figures.",
    "Tamaño del elemento estructurante": "Structuring element size",
    "En píxeles de la vista previa; se reescala solo a la resolución de cada exportación. 0 desactiva la limpieza sin quitar la marca de la casilla.": "Measured in preview pixels and rescaled for each export. Zero disables cleaning without unchecking the box.",
    "Mapa de probabilidad (.png)": "Probability map (.png)",
    "Silueta recortada, fondo transparente (.png)": "Silhouette on transparent background (.png)",
    "Contorno vectorial para calco (.svg)": "Vector outline for tracing (.svg)",
    "El mapa y la silueta se generan a la resolución completa del original. El contorno vectorial se traza sobre la vista previa: para más detalle, sube la resolución de trabajo y vuelve a calcular la clasificación. El mapa de probabilidad muestra siempre el resultado sin limpiar, para que sirva de referencia al ajustar el umbral; la limpieza morfológica, si está activada, se aplica a la silueta y al contorno.": "Map and silhouette use full resolution. The outline uses preview resolution. Increase working resolution and run classification again for more detail. The probability map always shows raw results. Cleaning applies to silhouettes and outlines only.",
    "Abrir": "Open",
    "Ajustes": "Settings",
    "Comparar": "Compare",
    "Calco": "Trace",
    "Realce de pigmentos y grabados en arte rupestre": "Enhance pigments and engravings in rock art",
    "Abrir fotografía": "Open photo",
    "Cámara": "Camera",
    "Procesamiento local · Tus fotos se quedan en tu dispositivo": "Processed locally · Your photos stay on this device",
    "¿Primera vez? Ver tutorial": "First time? Start tutorial",
    "Cancelar": "Cancel",
    "Capturar": "Capture",
    "Dividir": "Split",
    "Lupa": "Lens",
    "Dos": "Two",
    "Cuatro": "Four",
    "Filtros": "Filters",
    "Ajustar al panel": "Fit to panel",
    "Zoom vinculado · Vistas previas": "Linked zoom · Previews",
    "Anterior": "Previous",
    "Siguiente": "Next",
    "Posición de los filtros en escritorio": "Desktop filter position",
    "Derecha": "Right",
    "Izquierda": "Left",
    "Abajo": "Bottom",
    "Tamaño de las miniaturas": "Thumbnail size",
    "Ajustar todos los filtros al panel": "Fit all filters to panel",
    "Normal": "Standard",
    "Grande": "Large",
    "Mostrar descripciones de los filtros": "Show filter descriptions",
    "Reducir transparencias": "Reduce transparency",
    "Idioma": "Language",
    "Restablecer apariencia": "Reset appearance",
    "Volver a la interfaz clásica": "Switch to classic interface",
    "Guía de filtros": "Filter guide",
    "Herramienta": "Tool",
    "Modo de trabajo": "Workspace",
    "Vista previa en directo de la cámara": "Live camera preview",
    "Alejar la imagen": "Zoom out",
    "Acercar la imagen": "Zoom in",
    "Ajustar la imagen a la ventana": "Fit image to window",
    "Ajustar la altura del visor": "Resize viewer height",
    "Ajustar el reparto de ancho": "Resize panels",
    "Presets por pigmento": "Pigment presets",
    "Borrar la configuración seleccionada": "Delete selected preset",
    "Punto negro": "Black point",
    "Punto blanco": "White point",
    "Histograma de luminancia de la imagen procesada": "Processed image luminance histogram",
    "Abrigo del Ciervo, panel 1": "Deer shelter, panel 1",
    "Cerrar el manual": "Close guide",
    "Vista": "View",
    "Calco experimental": "Experimental tracing",
    "Información": "Information",
    "Personalizar interfaz": "Customise interface",
    "Filtro de cámara en vivo": "Live camera filter",
    "Realce en vivo · Experimental": "Live enhancement · Experimental",
    "División entre original y realce": "Split between original and enhanced image",
    "Un píxel de la foto por píxel de pantalla": "One photo pixel per screen pixel",
    "Ver píxeles originales": "View original pixels",
    "Ocultar controles": "Hide controls",
    "Vistas simultáneas": "Simultaneous views",
    "Ancho del panel de filtros": "Filter panel width",
    "Arrastra para cambiar el ancho. Doble clic para restablecer.": "Drag to resize. Double-click to reset.",
    "Ajustar todas las miniaturas al tamaño del panel": "Fit all thumbnails to the panel",
    "Vista aproximada de cada filtro": "Approximate preview of each filter",
    "Mostrar controles": "Show controls",
    "Cerrar tutorial": "Close tutorial",
    "Opciones": "Options",
    "Cerrar": "Close",
    "Ajustes de realce": "Enhancement settings",
    "Exportar realce": "Export enhancement",
    "Personalizar": "Customise",
    "Cancelar selección": "Cancel selection",
    "Quitar zona": "Clear area",
    "Usar": "Use",
    "Rojo tenue": "Faint red",
    "Rojos": "Reds",
    "Amarillos": "Yellows",
    "Carbón": "Charcoal",
    "Sombras": "Shadows",
    "Contraste": "Contrast",
    "Ocre": "Ochre",
    "Rojo lavado": "Faded red",
    "Grabados": "Engravings",
    "Enfoque": "Sharpen",
    "Textura": "Texture",
    "Original · hasta 12 Mpx": "Original · up to 12 MP",
    "Píxeles originales": "Original pixels",
    "Zoom relativo al encuadre completo": "Zoom relative to fit",
    "Intensidad del estiramiento PCA": "PCA stretch intensity",
    "Intensidad del filtro seleccionado": "Selected filter intensity",
    "Mantén pulsado para ver el original": "Hold to see the original",
    "También puedes arrastrar una imagen al visor": "You can also drop an image into the viewer",
    "Rojo óxido, hematita tenue": "Oxide red, faint haematite",
    "Rojo óxido": "Oxide red",
    "Rojo lavado o degradado": "Washed-out or faded red",
    "Amarillo, ocre o calcita velada": "Yellow, ochre or a calcite veil",
    "Amarillo": "Yellow",
    "Carbón vegetal o negro desvaído": "Charcoal or faded black",
    "Varias capas superpuestas": "Overlapping layers",
    "Capas": "Layers",
    "Grabados e incisiones": "Engravings and incisions",
    "Textura erosionada, contorno difuso": "Eroded texture, blurred outlines",
    "Erosionado": "Eroded",
    "Luz dura y sombra profunda": "Harsh light and deep shadow",
    "-- Todavía no hay ninguna guardada --": "-- No saved presets yet --",
    "-- Usar una configuración guardada --": "-- Use a saved preset --",
    "¿Con qué nombre quieres guardar esta configuración?": "What would you like to name this preset?",
    "Guardar configuración": "Save preset",
    "Nombre repetido": "Duplicate name",
    "Sobrescribir": "Overwrite",
    "Eliminar": "Delete",
    "Eliminar configuración": "Delete preset",
    "Aceptar": "OK",
    "Abriendo": "Opening",
    "Calculando": "Processing",
    "Calculando…": "Processing…",
    "Cambiando la resolución de trabajo": "Changing working resolution",
    "Listo": "Ready",
    "Exportado": "Exported",
    "Arrastra sobre la imagen para dibujar el recuadro.": "Drag across the image to draw a rectangle.",
    "Arrastra sobre la imagen para marcar una zona de pintura.": "Drag across the image to mark paint.",
    "Arrastra sobre la imagen para marcar una zona de soporte.": "Drag across the image to mark rock.",
    "La selección es demasiado pequeña. Dibuja un recuadro más grande.": "The selection is too small. Draw a larger rectangle.",
    "La zona es demasiado pequeña. Arrastra un poco más.": "The area is too small. Drag a little farther.",
    "Elige un filtro para probar el realce en vivo (beta).": "Choose a filter to try live enhancement (beta).",
    "Cámara activa. Pulsa Capturar cuando lo tengas encuadrado.": "Camera ready. Press Capture when you are ready.",
    "Permiso de cámara denegado. Puedes cambiarlo en los ajustes del navegador.": "Camera access denied. You can change this in your browser settings.",
    "No se pudo acceder a la cámara de este dispositivo.": "Unable to access the camera on this device.",
    "Este navegador no permite usar la cámara.": "This browser does not support camera access.",
    "La cámara todavía se está iniciando. Prueba otra vez en un segundo.": "The camera is starting. Try again in a second.",
    "No se pudo mantener el filtro en vivo. Se muestra la cámara original.": "Live enhancement unavailable. Showing the unprocessed camera feed.",
    "La foto supera el límite del visor. El PNG se exporta a resolución completa.": "This photo exceeds viewer limits. PNG export still uses the full resolution.",
    "No se pudieron cargar las vistas previas.": "Unable to load previews.",
    "No se pudo volver a abrir la imagen con la nueva resolución.": "Unable to reload the image at this resolution.",
    "Selecciona primero una configuración guardada.": "Select a saved preset first.",
    "Todavía no has guardado ninguna configuración.": "No presets saved yet.",
    "Código aplicado correctamente.": "Code applied.",
    "Código copiado al portapapeles.": "Code copied to clipboard.",
    "Código generado. Cópialo para compartirlo.": "Code created. Copy it to share.",
    "No hay ningún código que copiar.": "There is no code to copy.",
    "Selecciona y copia el código manualmente.": "Select and copy the code manually.",
    "Coordenadas copiadas al portapapeles.": "Coordinates copied to clipboard.",
    "Aún no hay coordenadas disponibles.": "No coordinates available yet.",
    "Obteniendo coordenadas…": "Getting coordinates…",
    "Permiso de ubicación denegado. Actívalo en los ajustes del navegador si quieres registrar las coordenadas.": "Location access denied. Enable it in browser settings to record coordinates.",
    "El GPS está tardando demasiado. Prueba a salir al exterior y vuelve a marcar la casilla.": "GPS timed out. Try moving outside and checking the box again.",
    "Este navegador no puede obtener la ubicación.": "Location unavailable in this browser.",
    "No se pudo obtener la ubicación en este momento.": "Location currently unavailable.",
    "Se ha activado también «Exportar parámetros (.json)»: las coordenadas se guardan ahí.": "Settings export is enabled to store coordinates in the .json file.",
    "Clasificando pintura y soporte": "Classifying paint and rock",
    "Exportando el mapa de probabilidad": "Exporting probability map",
    "Exportando la silueta recortada": "Exporting silhouette",
    "Marca al menos una zona de pintura y una de soporte antes de calcular.": "Mark at least one paint area and one rock area before classifying.",
    "Espera a que termine el cálculo antes de exportar.": "Wait for processing to finish before exporting.",
    "Marca al menos una casilla: imagen o parámetros.": "Choose at least one item to export, image or settings.",
    "No hay ninguna imagen cargada todavía.": "No image loaded yet.",
    "Ya hay una exportación en marcha.": "An export is already running.",
    "Carga primero una imagen.": "Load an image first.",
    "Suelta un archivo de imagen (JPG, PNG…).": "Drop an image file (JPG, PNG…).",
    "JSON no válido.": "Invalid JSON."
};

function translate(key) {
    if (Object.hasOwn(english, key)) return english[key];
    return key
        .replace(/^(\d+) zonas?$/, (_, n) => n + (n === '1' ? ' area' : ' areas'))
        .replace(/^(\d+ × \d+), completa$/, '$1, full resolution')
        .replace(/^Imagen (\d+)$/, 'Image $1')
        .replace(/^Exportando a (.+)$/, 'Exporting at $1')
        .replace(/^Vista a (.+?) para ir rápido\. Al exportar en PNG se usan los (.+?) Mpx completos\.$/, 'Preview at $1. PNG export uses all $2 MP.')
        .replace(/^Vista reducida a (.+)$/, 'Preview reduced to $1')
        .replace(/^Configuración "(.+)" (guardada|aplicada|eliminada)\.$/, (_, name, verb) =>
            'Preset "' + name + '" ' + ({ guardada:'saved', aplicada:'applied', eliminada:'deleted' })[verb] + '.')
        .replace(/^Ya existe una configuración llamada "(.+)"\. ¿Quieres sobrescribirla\?$/, 'Overwrite the existing preset "$1"?')
        .replace(/^¿Seguro que quieres eliminar la configuración "(.+)"\?$/, 'Delete the preset "$1"?')
        .replace(/^Muestras de pintura y soporte de (\d+) y (\d+) píxeles\. Un (\d+) % .*? Un (\d+) % .*? Un (\d+) % .+$/,
            'Paint and rock samples contain $1 and $2 pixels. $3% resemble paint, $4% are ambiguous and $5% are unclassified. Review the samples if tones are missing.')
        .replace(/^([A-Za-z]+) · (.+)$/, (s, id, label) => Object.hasOwn(english, label) ? id + ' · ' + english[label] : s);
}

export function initLanguage() {
    const key = 'arqueostretch_language';
    const sources = new WeakMap();
    const attrs = ['title', 'placeholder', 'aria-label'];
    let language = 'es';

    function localise(node, attr) {
        const value = attr ? node.getAttribute(attr) : node.data;
        if (!value?.trim()) return;
        const memory = sources.get(node) || {};
        const last = memory[attr];
        const src = last?.shown === value ? last.source : value;
        const norm = src.trim().replace(/\s+/g,' ');
        const converted = language === 'en' ? translate(norm) : norm;
        const shown = converted === norm ? src : src.replace(src.trim(), () => converted);
        if (shown !== value) {
            memory[attr] = { source: src, shown };
            sources.set(node, memory);
            if (attr) node.setAttribute(attr, shown);
            else node.data = shown;
        }
    }

    function visit(node) {
        if (node.nodeType === 3) {
            if (node.parentElement?.closest('script,style,textarea,#guideTitle,#guideText,#guideNext,#favSelectPro option:not([value=""]),#favSelectSimple option:not([value=""])')) return;
            localise(node);
        } else if (node.nodeType === 1) {
            for (const attr of attrs) if (node.hasAttribute(attr)) localise(node, attr);
            for (const child of node.childNodes) visit(child);
        }
    }

    const selects = document.querySelectorAll('[data-language]');
    function apply(value) {
        language = value === 'en' ? 'en' : 'es';
        document.documentElement.lang = language;
        for (const select of selects) select.value = language;
        visit(document.body);
    }
    try { language = localStorage.getItem(key) || 'es'; } catch {}
    apply(language);
    for (const select of selects) select.onchange = () => {
        apply(select.value);
        try { localStorage.setItem(key, language); } catch {}
    };
    // Los mensajes de estado, menús y etiquetas se actualizan de forma asíncrona.
    new MutationObserver(records => {
        if (language === 'es') return;
        for (const entry of records) {
            if (entry.type === 'attributes') localise(entry.target, entry.attributeName);
            else if (entry.type === 'characterData') visit(entry.target);
            else for (const node of entry.addedNodes) visit(node);
        }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributeFilter: attrs });
}
