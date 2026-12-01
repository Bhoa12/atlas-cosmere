# Run 471 — evidence-bound investigation coverage

## Objetivo

Convertir el historial efímero de investigaciones completadas en una proyección de cobertura temática por sujeto, dominio, progreso y ámbito exacto de obras. La proyección identifica dimensiones ya investigadas y dimensiones todavía no registradas, sin convertir esos huecos en afirmaciones narrativas ni en recomendaciones no autorizadas.

## Hallazgo de integración reparado

El workflow de Run 470 terminó con un fallo reproducible en investigationSession.test.ts: el caso de seguimiento de sistemas de magia construía su entrada con context(), omitiendo answerCitations. Desde Run 470, recordCompleted exige al menos una cita canónica y rechazaba correctamente ese fixture. Se ha corregido el fixture para utilizar completedContext(); no se ha relajado el contrato de producción.

## Cambios

- Expone el orden canónico de dominios y el catálogo de temas desde investigationDomainTopics.ts, evitando duplicar taxonomías en el planificador.
- Añade planHoidInvestigationCoverage en investigationCoverage.ts.
- Vincula la proyección a la huella del sujeto, revisión y fingerprint de progreso, y fingerprint del ámbito de obras.
- Acepta únicamente entradas emitidas por la sesión local mediante su marca de identidad en memoria.
- Revalida el contrato metadata-only, la taxonomía dominio/tema, fingerprints, recuento de citas y secuencias únicas.
- Ignora entradas válidas pero pertenecientes a otro sujeto, progreso o ámbito.
- Falla de forma cerrada ante historial serializado, clonado, manipulado o estructuralmente inválido.
- Devuelve por dominio los temas registrados, los pendientes y un estado unexplored | partial | explored.
- No ordena ni recomienda temas: informa de huecos de cobertura para que una capa posterior pueda priorizarlos solo después de comprobar intereses, evidencias y autorización narrativa.

## Semántica y límites

- recordedTopics significa que la sesión registró una investigación completada con citas canónicas; no significa que el tema esté agotado ni que cada afirmación esté semánticamente demostrada.
- La huella de citas identifica el conjunto de referencias usado; no demuestra entailment. La autoridad de claims y citas sigue en el runtime exact-unit y las atestaciones editoriales.
- La proyección no devuelve etiquetas de sujetos, IDs de obras, capítulos, localizadores, IDs de evidencias, digests de citas, preguntas, respuestas ni texto fuente.
- El resultado no concede acceso a fuentes, no amplía el ámbito de obras y no cambia progreso ni permisos anti-spoiler.
- El módulo es provider-neutral y no realiza llamadas de red.
- No se leen, extraen, copian ni suben EPUB, XHTML, pasajes ni texto protegido. Los fixtures son sintéticos.

## Validación

El workflow dedicado ejecuta regresiones de historial de investigación (incluida la reparación del fixture de Run 470), pruebas de cobertura temática, planificador y presentador de contexto, conversación de contexto, TypeScript estricto y git diff --check.

No se declarará CI superada hasta recibir resultados de GitHub Actions sobre el HEAD final del PR.
