# Hoid IA — Run 398: puente entre dominios de investigación y taxonomía editorial

## Objetivo

Unificar los contratos de seguimiento conversacional con la taxonomía editorial que valida asignaciones revisadas. Antes, los dominios de conversación y los temas editoriales eran dos vocabularios cerrados independientes. Una dimensión podía ser válida para una pregunta de seguimiento, pero no existir en el esquema de asignaciones editoriales.

## Cambio

Se añaden cinco familias editoriales alineadas con los cinco dominios de investigación:

| Dominio conversacional | Tema editorial | Dimensiones |
|---|---|---|
| `character-evolution` | `character-evolution` | perspective, knowledge, capability, affiliation, relationship, status, motivation, cause |
| `magic-system` | `magic-system` | principle, rule, limitation, cost, application, exception, interaction |
| `entity-dossier` | `entity-dossier` | knowledge, capability, affiliation, status, motivation |
| `entity-relationship` | `entity-relationship` | relationship, cause, development, consequence |
| `entity-timeline` | `entity-timeline` | event, sequence, evidence |

Los temas preexistentes (investiture-system, organization, artifact, phenomenon, character, place y narrative-theme) conservan sus identificadores y dimensiones. Las nuevas familias no reescriben asignaciones anteriores.

## Nuevo contrato

`src/hoid/investigationTopicBridge.ts` proporciona dos conversiones cerradas:

- `resolveHoidInvestigationTopicAssignmentDimension(domain, dimension)`: resuelve una dimensión de seguimiento a su tema editorial.
- `resolveHoidInvestigationDimensionForTopic(topicId, dimensionId)`: resuelve una asignación editorial a su dominio conversacional.

Ambas conversiones rechazan estados raíz (`overview`, `timeline`), dominios desconocidos, dimensiones cruzadas y temas editoriales no mapeados. La conversión es uno-a-uno para las cinco familias. `conversationTurnEnvelope.ts` usa el puente al canonizar cada seguimiento, por lo que una dimensión no solo debe pertenecer al dominio conversacional: también debe existir en la taxonomía editorial correspondiente.

## Límites de seguridad

Este puente solo resuelve metadatos de taxonomía. No:

- crea asignaciones editoriales;
- aprueba afirmaciones;
- incorpora texto de los EPUB;
- autoriza citas o respuestas;
- modifica el progreso;
- desbloquea capítulos ni spoilers;
- activa recomendaciones narrativas.

La validación de una asignación sigue exigiendo una afirmación aprobada, su hash exacto, evidencia con documento de capítulo verificado y revisión editorial. El registro de producción `HOID_APPROVED_TOPIC_ASSIGNMENTS` permanece vacío hasta que existan asignaciones reales revisadas y su recibo de activación válido.

Las pruebas usan únicamente afirmaciones y evidencias sintéticas. No contienen pasajes de las fuentes privadas.

## Cronología y relaciones

Las dimensiones `sequence` y `event` describen clasificación y secuencia documental. No afirman por sí mismas el orden canónico de acontecimientos dentro del universo. Las dimensiones `cause` y `consequence` requieren evidencia explícita; no se deducen de la coaparición de entidades.

## Validación

El workflow `.github/workflows/hoid-run398-investigation-topic-bridge.yml` ejecuta:

- pruebas de ida y vuelta para todas las dimensiones de los cinco dominios;
- rechazo de estados raíz y combinaciones cruzadas;
- validación de asignaciones sintéticas mediante el validador editorial real;
- regresiones de taxonomía, envelope y sesión;
- TypeScript estricto para los contratos modificados.

Solo se considerará validado el HEAD final cuando GitHub Actions termine en `success`.

## Aislamiento

- Rama: `feat/hoid-ia-core-run398`.
- Base: `feat/hoid-ia-core-run397`, HEAD inicial `a579bd38b34572e782187a884ff80b91b542747b`.
- No se modifica `main` ni ninguna rama anterior.
- No se fusiona ni se activa auto-merge.
