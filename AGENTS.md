# ArqueoStretch — instrucciones para agentes de desarrollo

Estas reglas se aplican a todo el repositorio, independientemente del modelo o herramienta. ArqueoStretch es una implementación independiente, libre (MIT), de realce fotográfico para documentación de arte rupestre; no es una copia de DStretch. El responsable del proyecto decide las prioridades y autoriza las publicaciones.

## Antes de editar

1. Lee el apartado «Para modificarlo» de [README.md](README.md), el mapa de [ARCHITECTURE.md](ARCHITECTURE.md), la tarea pertinente de [ROADMAP.md](ROADMAP.md) y [TESTING.md](TESTING.md).
2. Comprueba la rama, el estado de Git, la versión de `version.js` y los archivos reales que participan en la función. No supongas que una descripción antigua sigue siendo correcta.
3. Identifica el problema y los criterios de aceptación; si afectan a resultados científicos, privacidad, arquitectura, dependencias o diseño global, presenta primero un plan y solicita autorización para el cambio de alcance. Para un arreglo pequeño, procede sin burocracia innecesaria.
4. Preserva cambios ajenos. No borres, resetees ni sobrescribas trabajo del usuario. Trabaja en una rama de tarea a partir de la versión acordada; no publiques en `main` ni hagas merge, despliegues o force-push sin autorización expresa.

## Invariantes del producto

- Aplicación web estática/PWA, procesamiento en el dispositivo y funcionamiento offline tras la primera carga. No introducir servidores, cuentas, telemetría, CDN necesarios, APIs externas ni enviar fotografías, rutas, EXIF o coordenadas sin aprobación expresa. No subir material arqueológico sensible a servicios de IA, repositorios públicos o herramientas de prueba.
- Mantener la importación habitual y TIFF/RAW soportados, exportación a resolución completa cuando sea viable, comparación, minimapa, lupa, zona de cálculo, cámara, calco, configuraciones y JSON anteriores. No eliminar funciones ni rebajar silenciosamente la resolución o calidad para solucionar rendimiento.
- Los realces son falso color, no identificación de pigmentos. El mapa de calco estima parecido con muestras, no certeza arqueológica. No afirmar mejoras científicas o compatibilidades no comprobadas; mostrar límites y errores honestamente.
- Mantener determinismo y reproducibilidad. No cambiar fórmulas, redondeos, espacios de color, matrices, constantes, escalado ROI, límites de memoria ni interpretación del JSON sin explicar qué cambia, añadir pruebas comparativas y acordar una estrategia de compatibilidad. Si el resultado cambia deliberadamente, documentar versión/migración.
- El pipeline actual es RGB de 8 bits/canal incluso si el archivo importado tiene más profundidad. No prometer resultados nativos de 16 bits hasta implementar y verificar el pipeline completo.
- No añadir dependencias ni grandes frameworks para resolver cambios locales. Justificar nuevas bibliotecas por tamaño, licencia, disponibilidad offline, mantenimiento y compatibilidad.

## Interfaz

- Mantener la identidad visual actual: visor protagonista, interfaz redondeada y sobria con transparencias controlables, iconos coherentes, controles compactos, sin adornos innecesarios. No rediseñar toda la web por un arreglo localizado.
- Escritorio: priorizar nitidez de imagen, panel ajustable, zoom y análisis detallado. Móvil: priorizar pantalla, respuesta táctil, navegación sencilla y uso rápido en campo; no copiar sin más controles de ratón.
- Conservar interfaz clásica y estudio mientras estén soportados. Revisar CSS en orden y especificidad; no resolver conflictos acumulando `!important`.
- Toda nueva cadena visible debe contemplar español, gallego, portugués (Portugal), catalán, inglés, francés, italiano y alemán. Mantener etiquetas y navegación accesibles con teclado, estados de foco y mensajes de error.

## Implementar y verificar

- Cambios pequeños y enfocados. Reutiliza módulos existentes. El código ejecutado se describe en ARCHITECTURE; no editar copias de raíz por nombre parecido sin comprobar referencias.
- Windows: `npm install`, `npm run build`, `py server.py` (o `python server.py`); abre http://127.0.0.1:8000 y /tests.html. La ruta equivalente en Unix es `python3 server.py`. Reconstruye dist después de editar; utiliza esta vía con aislamiento para probar RAW.
- Ejecuta las pruebas pertinentes y la lista manual de [TESTING.md](TESTING.md). Antes de publicar, exige suite completa con RAW realmente ejecutado. Para cambios de UI, comprueba visualmente escritorio y móvil; para cambios matemáticos compara entradas/salidas con la base.
- Si añades/mueves módulos, revisa imports, `sw.js`, assets offline y build. Mantén COOP/COEP requeridos por RAW. `version.js` es fuente única de versión: incrementarla cuando se autorice una versión que cambia la app, no para documentación sin cambios en ejecución.
- No inventar resultados: si faltan archivos reales, dispositivo, navegador, entorno o pruebas, indicar «no verificado», no «funciona». Un build correcto no demuestra exactitud científica.

## Entrega

Resume cambios, archivos afectados, comprobaciones y resultado, limitaciones y cualquier decisión no solicitada. Para cambios de comportamiento, actualiza README o documentación pertinente; añade entrada en CHANGELOG cuando corresponda. Si queda trabajo, anótalo en ROADMAP o un issue sin convertir propuestas en hechos. Entrega la rama/PR para revisión; la aprobación científica y la publicación corresponden al responsable.

No incluir información privada, claves ni fotografías sin licencia en commits. Nunca ocultar regresiones ni modificar tests solo para obtener verde.
