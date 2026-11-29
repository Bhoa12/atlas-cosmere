# Hoid IA — Run 397: estados de investigación explícitos

## Hallazgo

El workflow de Run 396 falló en una prueba heredada que intentaba registrar `overview` dentro del dominio `character-evolution`. La taxonomía de Run 396 permite `overview` únicamente como estado raíz de `entity-dossier`; además, el fixture reutilizaba sugerencias con la forma `dimension`, propia de evolución de personajes, para un dominio que requiere `topic`.

El fallo era del contrato de prueba, no una razón para relajar el validador. Aceptar `overview` en todos los dominios debilitaría la separación semántica que Run 396 acababa de introducir.

## Cambio de contrato

`src/hoid/investigationDomainTopics.ts` separa explícitamente:

- `HoidInvestigationState`: raíces de investigación (`overview`, `timeline`).
- `HoidConversationFollowUpDimension`: dimensiones que pueden convertirse en preguntas.

El nuevo predicado `isHoidInvestigationState(domain, state)` valida la pertenencia de cada raíz:

- `overview` solo es válido en `entity-dossier`.
- `timeline` solo es válido en `entity-timeline`.

Ambos estados pueden registrarse en el historial, pero nunca aparecen como preguntas de seguimiento. La validación sigue cerrada ante dominios desconocidos y combinaciones cruzadas.

## Regresiones

- Corrige el caso de overview para usar el dominio `entity-dossier` y sugerencias con la forma `topic`.
- Añade una regresión que demuestra que registrar el estado raíz `timeline` no suprime las dimensiones `event`, `sequence` o `evidence`.
- Amplía la prueba de taxonomía para verificar que cada estado raíz solo pertenece a su dominio.
- Conserva las comprobaciones de progreso, fingerprint, ámbito de obras y tickets de sesión.

## Seguridad y spoilers

El cambio no amplía el conjunto de evidencias, no habilita adaptadores narrativos y no modifica el progreso. Las preguntas siguen necesitando citas que ya estén presentes en la respuesta autorizada. Las pruebas utilizan datos sintéticos; no incorporan contenido de los EPUB privados.

## Validación

El workflow `.github/workflows/hoid-run397-investigation-state-contracts.yml` ejecuta Vitest para la taxonomía, envelope y sesión, además de TypeScript estricto para los módulos y HoidScreen. El resultado solo se considerará válido cuando GitHub Actions termine en `success` para el HEAD final.

## Aislamiento

- Rama: `feat/hoid-ia-core-run397`.
- Base: `feat/hoid-ia-core-run396`, HEAD inicial `d7929ab8e63a4025516d1917bd807f20501c4ec0`.
- Run 396 permanece abierto y sin modificar.
- No se modifica `main` ni ninguna rama anterior.
- No se fusiona ni se activa auto-merge.
