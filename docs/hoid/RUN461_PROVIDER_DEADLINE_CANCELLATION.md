# Run 461 — cancelación cooperativa de proveedores de compatibilidad

## Hallazgo

El runtime ya disponía de `invokeWithProviderDeadline()`, que instala el
deadline antes del despacho, aborta la señal del adaptador al vencer el plazo
y descarta resultados tardíos. Sin embargo, las rutas de compatibilidad de
`HoidService` y `HoidPipeline` seguían usando `answerWithinTimeout()`.
Ese helper limitaba el tiempo de espera del llamante, pero no notificaba al
adaptador que debía detener su operación.

## Cambios

- Se añade `HoidProviderInvocationContext`, un contrato opcional y neutral
  que contiene únicamente un `AbortSignal` por invocación.
- `HoidService` pasa a usar `invokeWithProviderDeadline()`.
- `HoidPipeline` aplica el mismo límite a las rutas de texto libre,
  contexto enriquecido y claims con evidencia.
- Los adaptadores antiguos con un único argumento siguen siendo compatibles;
  los adaptadores conscientes de cancelación pueden propagar la señal a su
  transporte HTTP/SDK.
- Un timeout inválido no despacha el proveedor.
- Las respuestas tardías no pueden volver a entrar en el flujo de validación
  ni presentarse al lector.
- Se documenta que la cancelación física remota depende de que el adaptador
  respete la señal; Hoid sí descarta localmente cualquier resultado tardío.

## Seguridad preservada

La señal no contiene progreso, permisos, claims, contexto editorial ni texto
de EPUB. La autorización por obra/capítulo, la reconstrucción de citas y los
filtros anti-spoiler siguen siendo responsabilidad local. No se añaden SDKs,
reintentos automáticos, credenciales ni egress adicional.

## Pruebas añadidas

- Timeout de `HoidService`: aborta la señal y descarta texto tardío.
- Timeout de `HoidPipeline` legacy: mismo comportamiento.
- Propagación a proveedores contextuales.
- Propagación a proveedores evidence-bound.
- Deadline inválido: no se despacha el proveedor en ambas rutas.

Los resultados definitivos de Vitest y TypeScript deben confirmarse en CI sobre
el HEAD de esta rama antes de considerar la integración validada.

## Aislamiento

- Base: `feat/hoid-ia-core-run460`.
- Rama: `feat/hoid-ia-core-run461`.
- No se modifica `main`, Run 460 ni pull requests anteriores.
- Sin auto-merge y sin fusión.


## Ajuste de fixture detectado por la suite de integración

La suite incorporó `HoidServiceBoundary.test.ts` y detectó que su prueba de
snapshot usaba el ID sintético `book`, que no pertenece a la bibliografía y
por tanto se descarta correctamente en la validación edition-bound. El fixture
se cambió a `tfe` (obra catalogada) para que la prueba mida el aislamiento del
snapshot y no el comportamiento de descarte de obras desconocidas.
