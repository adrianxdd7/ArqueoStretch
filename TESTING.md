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

## Lista antes de publicar (anotar resultado, navegador/dispositivo)

| Área | Comprobación mínima |
|---|---|
| Build/caché | Build sin error, recursos locales sin 404, WebGL2 y workers; instalación/recarga en modo avión después de primera carga y actualización entre versiones |
| Importación | JPG/PNG, TIFF sintético y DNG sintético. Cargar archivo inválido y grande: mensaje controlado, sin interfaz bloqueada. Probar fotografías reales autorizadas si se dispone |
| Visor | Escritorio y móvil (también Safari real si se puede), ambos diseños, original/encajar 1:1, zoom, desplazamiento, minimapa, lupa/división, panel ajustable, miniaturas y comparación |
| Realce | Filtros de color y estructura, intensidad, niveles, ROI y quitar ROI; cambio rápido no muestra resultados obsoletos; revisar original y exportado |
| Exportación | PNG a dimensiones completas, JPEG con límites explícitos, original/realce/ambos, parámetros; abrir archivos en un lector independiente y revisar que minimapa/controles no salgan en exportación |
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
