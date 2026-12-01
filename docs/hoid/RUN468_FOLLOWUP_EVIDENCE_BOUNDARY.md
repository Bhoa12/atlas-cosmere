# Run 468 — follow-up evidence boundary

## Hallazgo

El historial de investigación filtraba dimensiones ya completadas por sujeto, dominio,
progreso y ámbito de obras. Sin embargo, la frontera aceptaba cualquier array no vacío
como citas de una pregunta de seguimiento. Eso no demostraba que la cita perteneciese
a la edición registrada, al ámbito seleccionado ni a la respuesta que acababa de ver
el lector.

## Cambios

- filterSuggestions exige ahora answerCitations: las citas de la respuesta que ya
  superó la validación narrativa y de progreso.
- Cada cita se valida contra el catálogo bibliográfico y el manifiesto de edición actual.
- Se comprueban sourceBookId, título canónico, capítulo, ordinal exacto y ambigüedad
  del rótulo de capítulo.
- La identidad del capítulo se resuelve con unitId y el localizador de la edición;
  no se selecciona una unidad por el número visible si es ambiguo.
- Las citas de cada seguimiento deben ser un subconjunto de las citas de la respuesta
  actual y pertenecer al ámbito de obras seleccionado.
- La ausencia, corrupción o incompatibilidad de la proyección de citas falla cerrada:
  no se muestran preguntas de seguimiento.
- La pantalla entrega al filtro únicamente las citas ya proyectadas de la respuesta.

## Autoridad y límites

Esta capa no concede acceso a capítulos ni sustituye la validación de progreso,
desbloqueo y evidencia del adaptador narrativo. Restringe las preguntas de seguimiento
a fuentes que ya fueron proyectadas en la respuesta autorizada del mismo turno.

No acepta citas creadas por proveedores, no amplía el ámbito de obras, no modifica el
ledger de lectura y no desbloquea spoilers. No almacena nuevas citas en el historial:
este continúa siendo metadata-only y efímero.

No se leen, extraen, copian ni suben EPUB, XHTML, pasajes, localizadores ni texto protegido.
Los fixtures usan únicamente metadatos sintéticos de manifiestos ya registrados.

## Pruebas

- Citas válidas ya mostradas en la respuesta.
- Cita válida de la misma obra pero ausente de la respuesta.
- Cita de otra obra fuera del ámbito.
- Ordinal de capítulo manipulado.
- Título bibliográfico no canónico.
- Ausencia o corrupción de answerCitations.
- Regresiones de dominios, temas, progreso, sesión y cancelación.

## Validación

El workflow específico ejecuta las pruebas de historial y presentación de contexto,
TypeScript estricto incluyendo HoidScreen.tsx y git diff --check.
El estado de CI se comunicará únicamente tras completarse sobre el HEAD final.
