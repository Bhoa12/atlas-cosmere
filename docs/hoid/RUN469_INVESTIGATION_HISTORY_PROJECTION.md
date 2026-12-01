# Run 469 — investigation history projection contract

## Hallazgo

La validación de Run 468 ejecutó también la suite de presentación del contexto de
investigación y detectó un fallo de integración que las pruebas aisladas de historial
no cubrían.

`CanonicalInvestigationContext` contiene `bookScope` porque la operación necesita
los IDs de obra durante la validación de la solicitud. `recordCompleted` propagaba
ese objeto completo mediante `...context` al historial, aunque
`HoidInvestigationHistoryEntry` declara deliberadamente un contrato más reducido.

El presentador de contexto aplica una validación exacta de las claves del historial.
Por eso rechazaba entradas con el campo adicional `bookScope` como
`invalid-history`. Además de romper la presentación, conservar los IDs de obra en
el historial contradecía el objetivo metadata-only.

## Corrección

- `recordCompleted` proyecta ahora explícitamente los siete campos declarados por
  `HoidInvestigationHistoryEntry`.
- `bookScope` permanece en el contexto de la petición y se utiliza para calcular
  `scopeFingerprint`, pero no se almacena en la entrada.
- Se añade una regresión que compara el conjunto exacto de claves y comprueba que
  los IDs de obra no aparecen en el historial serializado.
- Se conserva sin cambios la validación de citas de respuesta introducida en Run 468.

## Validación

El workflow de Run 469 ejecuta conjuntamente:

- `investigationSession.test.ts`
- `investigationContextPresentation.test.ts`
- `investigationContextConversation.test.ts`
- TypeScript estricto para HoidScreen y el contrato de investigación.
- `git diff --check`.

La validación de Run 468 falló en cinco pruebas de presentación con
`invalid-history`; las suites de historial y conversación pasaron. Run 469 no se
considerará validado hasta que el workflow conjunto termine correctamente sobre su
HEAD final.

## Privacidad y autoridad narrativa

El historial continúa siendo efímero y metadata-only: no conserva etiquetas,
preguntas, respuestas, citas, localizadores, IDs de evidencia ni IDs de obra.
La corrección no cambia el progreso, el catálogo, la autorización de fuentes ni los
filtros anti-spoiler.

No se leen, extraen, copian ni suben EPUB, XHTML, pasajes ni texto protegido.
