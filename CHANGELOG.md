# Historial de cambios

Este registro comienza con la base pública 0.16.1; no reconstruye artificialmente las versiones anteriores. Consultar el historial Git para ellas. Describir en cada nueva release cambios relevantes, limitaciones y migraciones, no una lista de cada modificación de código.

## [Sin publicar]

- Propuesta de documentación para continuidad del desarrollo: reglas de agentes, roadmap, arquitectura, contribución y criterios de pruebas. No cambia el comportamiento de la aplicación ni APP_VERSION.

## 0.16.1 — 2026-12-19

Base consolidada en main, commit `209357f` (PR #3, «Visor, cámara, comparación e importación RAW y TIFF»).

- Visor, comparación, cámara en directo e importación de RAW/TIFF en la versión publicada.
- La documentación de esta versión describe también el minimapa, el tutorial, idiomas, trabajo a resolución configurable, exportación PNG/JPEG/JSON y calco experimental.
- El motor trabaja en RGB8. Compatibilidad RAW depende del formato/cámara y TIFF tiene un subconjunto documentado. La cámara en directo es experimental.
- Los casos sintéticos TIFF/DNG existen en tests.html. Este registro no afirma que todas las combinaciones reales de cámara/navegador estén verificadas.

Fuente: README.md, version.js y el historial de main. Para notas exhaustivas de cambios, consultar PR #3.
