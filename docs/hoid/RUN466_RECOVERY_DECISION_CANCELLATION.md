# Run 466 — cancelación de restauración del contexto conversacional

## Hallazgo

La pantalla ya protegía las decisiones de recuperación mediante tickets de identidad
y comprobaciones posteriores a cada `await`. Sin embargo, esos tickets no tenían
`AbortSignal`. Una lectura de progreso o una restauración local que no cooperase
podía seguir manteniendo pendiente la espera de la UI después de que una decisión
nueva, un cambio de progreso o el desmontaje invalidase el ticket.

La operación era incapaz de hacer commit obsoleto, pero no se asentaba de forma
inmediata.

## Cambios

- Cada ticket de `HoidConversationRecoveryDecisionSession` posee un
  `AbortSignal` exclusivo, mientras el controlador permanece dentro de la sesión.
- `begin()` aborta la decisión anterior antes de emitir el nuevo ticket.
- `invalidate()` revoca el ticket activo y aborta inmediatamente su señal.
- `isCurrent()` exige identidad exacta, generación, propietario y señal no abortada.
- La carga inicial del checkpoint usa `awaitHoidSessionOperation`.
- La reanudación explícita usa la misma frontera para la lectura durable de progreso
  y para `restore()`.
- Las respuestas tardías y los rechazos de operaciones no cooperativas permanecen
  observados y no pueden actualizar la pantalla.

## Datos y autoridad

El checkpoint sigue guardando exclusivamente intención de interfaz: ámbito elegido,
temas, foco, intención de investigación y profundidad. No contiene respuestas,
preguntas, citas, evidencias, cursores, localizadores EPUB ni payloads de proveedor.

La restauración sigue requiriendo confirmación explícita. Un checkpoint no concede
permisos narrativos, no restaura un cursor y no dispara consultas automáticamente.
El progreso actual se vuelve a leer y comparar antes de aplicar la intención.

## Pruebas

Se amplía `recoveryDecisionSession.test.ts` para comprobar:

1. Una decisión nueva aborta la señal anterior.
2. La invalidación aborta el ticket activo.
3. Una restauración no cooperativa deja de bloquear la UI cuando se supersede.
4. Un rechazo tardío sigue observado y no se convierte en un error no gestionado.

La suite existente de `conversationRecoveryCheckpoint.test.ts` permanece como
regresión para canonicalización, digest, compare-and-swap, tombstones y poda de
ámbitos obsoletos.

## Límites

AbortSignal permite solicitar cancelación al almacenamiento o adaptador. Si la
implementación subyacente ignora la señal, no se garantiza que su trabajo físico
termine; sí se garantiza que la espera de pantalla se resuelva y que el resultado
tardío no alcance la UI.

No se modifica el ledger de progreso, la política anti-spoiler, el catálogo editorial
ni las autorizaciones de evidencia. No se leen ni se incorporan EPUB, XHTML o
pasajes protegidos.
