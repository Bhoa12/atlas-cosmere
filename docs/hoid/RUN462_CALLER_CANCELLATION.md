# Run 462 — cancelación iniciada por el llamante en APIs de compatibilidad

## Hallazgo

Run 461 añadió un deadline cooperativo a las rutas de texto, contexto y
afirmaciones con evidencia de `HoidService` y `HoidPipeline`. El adaptador
recibía un signal propio de la invocación, pero esas dos APIs no aceptaban una
señal del llamante. Por tanto, un consumidor directo no podía cancelar una
solicitud antes de que venciera el timeout.

La pantalla de conversación ya dispone de una sesión de turnos cancelable y
el runtime estricto de claims ya propaga su señal. Este cambio cierra la brecha
de las rutas de compatibilidad; no duplica el control de cancelación de la UI.

## Cambios

- Añade el contrato neutral `HoidAnswerCallOptions` con un `AbortSignal`
  opcional.
- Añade `request-cancelled` al conjunto de razones de `HoidAnswer`.
- `HoidService.answer(request, options?)` transmite la cancelación al helper
  de deadline y a las comprobaciones asíncronas locales.
- `HoidPipeline.answer(request, options?)` hace lo mismo para los proveedores
  legacy, contextuales y evidence-bound.
- Si el llamante ya canceló, no se despacha el proveedor.
- Si cancela durante una invocación, el runtime aborta el signal exclusivo
  del adaptador, devuelve `request-cancelled` y descarta resultados tardíos.
- Los llamantes existentes que omiten el segundo argumento conservan el
  comportamiento anterior.

## Límites de confianza

- El signal del llamante nunca se añade al payload narrativo.
- El proveedor recibe un signal nuevo y exclusivo de la invocación, no el
  objeto de opciones ni el signal original del llamante.
- La cancelación no cambia progreso, ámbito de obra, evidencias, checkpoints
  ni estado editorial.
- La autorización anti-spoiler continúa siendo local.
- Un adaptador no cooperativo puede seguir ejecutándose remotamente; Hoid
  garantiza que su resultado tardío no se valida ni se presenta.

## Pruebas

`providerCallerCancellation.test.ts` cubre:

- cancelación previa al despacho en ambas APIs;
- cancelación durante `HoidService`;
- cancelación durante proveedores legacy y contextuales de `HoidPipeline`;
- cancelación durante proveedores evidence-bound;
- señal exclusiva abortada y descarte de respuestas tardías.

La suite de Run 462 debe pasar junto con las pruebas de deadlines, snapshots
inmutables y TypeScript estricto antes de considerar validada esta integración.

## Aislamiento

- Base: `feat/hoid-ia-core-run461`.
- Rama: `feat/hoid-ia-core-run462`.
- La rama se crea desde el HEAD exacto de Run 461.
- No se modifica `main`, la rama Run 461 ni el PR #354.
- Sin auto-merge y sin fusión.
