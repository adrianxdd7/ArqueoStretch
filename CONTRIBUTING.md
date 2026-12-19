# Contribuir a ArqueoStretch

Las reglas de desarrollo se encuentran en [AGENTS.md](AGENTS.md). Aplican a personas y herramientas de IA. La dirección del producto se acuerda con su responsable; [ROADMAP.md](ROADMAP.md) es orientativo.

## Arranque

Clonar el repositorio con Git o abrir su copia local en Antigravity/Codex/IDE (raíz donde están index.html y AGENTS.md). Consultar [README.md](README.md), [ARCHITECTURE.md](ARCHITECTURE.md) y [TESTING.md](TESTING.md). En Windows, instalar Node/npm y Python 3. No ejecutar el proyecto desde file://.

## Cambios

1. Seleccionar una tarea o describir el error, navegador, pasos y resultado esperado/obtenido. Evitar adjuntar fotos sensibles; usar ejemplos sintéticos o con permiso.
2. Sin cambios pendientes ajenos, partir de la base acordada (normalmente main actualizado) en una rama `fix/...`, `feat/...` o `docs/...`. No añadir dist, node_modules, secretos o archivos temporales al commit.
3. Introducir el cambio mínimo útil siguiendo los invariantes. Mantener documentación, traducciones y pruebas sincronizadas con el comportamiento.
4. Revisar diff y pruebas. Abrir PR con motivo, cambios concretos, resultados, límites y relación con roadmap/issue. El responsable revisa y decide merge. main despliega automáticamente a producción en el Vercel actual.
5. Si es una release de código, actualizar version.js y CHANGELOG según la versión autorizada, revisar caché/actualización y probar la web después del despliegue. Para docs únicamente no incrementar APP_VERSION. Si hay una regresión publicada, avisar y proponer revertir la revisión concreta, no reescribir historial.

## Trabajo con varios modelos

Usar ramas independientes para tareas distintas; no permitir que dos agentes editen simultáneamente la misma rama o los mismos módulos. Pedir a un segundo agente una revisión del diff sin editar cuando la tarea sea delicada. La autoridad es el repositorio y las pruebas, no la memoria de una conversación. No activar gastos extra ni acciones de despliegue por defecto.

Prompt para iniciar una tarea:

> Lee AGENTS.md y las secciones pertinentes de README, ARCHITECTURE, TESTING y ROADMAP. Comprueba base y estado de Git. La tarea es [problema/objetivo]. Conserva todo lo demás. Propón el cambio y sus pruebas, impleméntalo en una rama, valida y entrega el diff para revisión. No hagas merge en main. Si faltan recursos o pruebas, indícalo.

Al terminar la sesión, dejar un resumen reproducible en el PR o issue con lo hecho, comprobaciones, decisiones y pendientes. No guardar historial privado de chat en un repositorio público.

## Licencia y ciencia

Contribuciones compatibles con MIT y licencias de dependencias. Citar autores y métodos; usar recursos con permiso. No incorporar código/arte de terceros de forma que infrinja su licencia. No presentar una imagen realzada como prueba concluyente de pigmento sin interpretación arqueológica independiente.
