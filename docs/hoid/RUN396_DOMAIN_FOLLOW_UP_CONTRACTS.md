# Hoid IA — Run 396: contratos de seguimiento por dominio

## Objetivo

Unificar la taxonomía de dimensiones de investigación para que el contrato del turno conversacional y el historial efímero de investigación no mantengan listas divergentes.

## Contrato único

`src/hoid/investigationDomainTopics.ts` define los dominios narrativos que pueden registrar temas y las dimensiones de seguimiento válidas:

| Dominio | Temas de seguimiento |
|---|---|
| Evolución de personaje | Perspectiva, conocimiento, capacidad, afiliación, relación, estado, motivación y causa |
| Sistema de magia | Principio, regla, limitación, coste, aplicación, excepción e interacción |
| Expediente de entidad | Conocimiento, capacidad, afiliación, estado y motivación |
| Relación entre entidades | Relación, causa, desarrollo y consecuencia |
| Cronología de entidad | Acontecimiento, secuencia documental y evidencia |

`overview` solo es un estado válido en `entity-dossier`, y la raíz `timeline` solo en `entity-timeline`. Ambos pueden registrarse como estado de investigación, pero nunca son dimensiones de seguimiento. El validador expone esta distinción mediante `isHoidInvestigationState`.

## Fronteras de seguridad

- El envelope acepta únicamente dimensiones permitidas para el dominio de la respuesta.
- Cada seguimiento debe citar capítulos que ya estén citados por el mismo envelope de respuesta.
- No se admiten citas añadidas, referencias de otras obras fuera del conjunto original ni preguntas duplicadas por dimensión.
- El historial registra únicamente fingerprints de sujeto, dominio, tema, revisión, fingerprint de progreso, ámbito y secuencia.
- El historial no conserva preguntas, respuestas, etiquetas de sujeto, citas, evidencias ni localizadores EPUB.
- Seleccionar una sugerencia solo prepara el compositor; el envío vuelve a pasar por la ruta normal de autorización de progreso y evidencias.

## Semántica temporal

Las dimensiones `event`, `sequence` y `evidence` describen evidencia documental. No autorizan inferir cronología interna. En comparaciones entre obras, el orden sigue siendo indeterminado salvo que una afirmación editorial revisada lo establezca expresamente.

## Estado de activación

Este cambio amplía y centraliza contratos y filtros; no crea hechos ni activa anotaciones narrativas. Los adaptadores de expediente, relación y cronología todavía deben emitir sugerencias respaldadas por anotaciones editoriales revisadas y por citas pertenecientes a la respuesta actual. Hasta entonces, no se mostrarán nuevas sugerencias de esos dominios.

Las pruebas utilizan únicamente datos sintéticos. No inspeccionan ni incorporan contenido de los EPUB privados.
