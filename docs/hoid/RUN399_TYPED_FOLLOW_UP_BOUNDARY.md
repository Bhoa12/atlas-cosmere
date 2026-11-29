# Hoid IA — Run 399: endurecimiento tipado del límite de seguimientos

## Objetivo

Corregir la regresión de TypeScript detectada al integrar Run 398 y hacer que el contrato del puente editorial exprese el tipo más estrecho que realmente devuelve.

## Hallazgo

El workflow de integración de Run 398 ejecutó correctamente 49 pruebas de Vitest, pero falló en TypeScript estricto. La función canonicalFollowUps pasaba item.dimension (un valor unknown procedente de un objeto no confiable) a Set<string>.has y Set<string>.add. El puente validaba el valor en tiempo de ejecución, pero su resultado no estrechaba el tipo de la propiedad original.

## Cambios

- Comprueba explícitamente que la dimensión no confiable sea una cadena antes de usarla como clave.
- Valida la pregunta en una variable local, conservando el estrechamiento de tipo de safeText.
- Utiliza la dimensión canónica devuelta por el puente al construir el seguimiento.
- Estrecha HoidInvestigationTopicAssignmentDimension.dimensionId a HoidConversationFollowUpDimension; deja de exponer el conjunto más amplio de dimensiones editoriales.
- Añade pruebas adversariales para dimensiones null, numéricas, booleanas, objeto y array.
- Añade una regresión del tipo canónico del puente.

## Seguridad y spoilers

- Los valores de entrada siguen tratándose como no confiables.
- Las dimensiones inválidas se rechazan antes de consultar el historial o construir la respuesta.
- El puente continúa siendo metadata-only: no crea afirmaciones, no aprueba evidencia, no cambia el progreso ni desbloquea capítulos.
- Cada seguimiento conserva la restricción de citas ya incluidas en la misma respuesta autorizada.
- No se añaden datos narrativos, resúmenes ni pasajes de EPUB.
- Las pruebas usan únicamente fixtures sintéticos.

## Validación

El workflow dedicado ejecuta las pruebas del puente, envelope, taxonomía y sesión, seguido de TypeScript estricto incluyendo HoidScreen. La validación se considerará completada solo cuando GitHub Actions termine en success para el HEAD final.

## Aislamiento

- Rama: feat/hoid-ia-core-run399.
- Base exacta: feat/hoid-ia-core-run398, SHA 2cdae6c4779af3fc69a9efa7bf9951be1e162be7.
- No modifica main, Run 398 ni otras ramas.
- PR en borrador, sin auto-merge.
