# Run 463 — cancelación inmediata de operaciones de pantalla

## Hallazgo

La sesión de turnos y el botón «Cancelar respuesta de Hoid» ya propagaban un
AbortSignal a los adaptadores. Sin embargo, la auditoría de
HoidScreen.enviarMensaje() encontró awaits de nivel de pantalla que no estaban
vinculados a esa señal: la lectura inicial/final del progreso, la consulta de
contexto de lectura y varias ejecuciones de adaptadores.

Si una operación local no cooperaba con la señal, el botón podía abortar el
ticket pero el indicador de carga y el turno seguían esperando a que la
promesa original terminara.

## Cambios

- Añade conversationTurnOperation.ts como frontera común para cada operación
  asíncrona propiedad de un turno de pantalla.
- Comprueba que el ticket exacto siga siendo actual antes de despachar.
- Usa awaitHoidOperationWithSignal() para que la cancelación o supersesión
  resuelva la espera de la UI aunque el adaptador subyacente no coopere.
- Revalida el ticket y la señal después de la operación.
- Envuelve las once esperas asíncronas de enviarMensaje(): progreso inicial y
  final, recomendaciones, contexto de progreso y seis adaptadores narrativos.
- Los callbacks isCurrent de los dispatches también exigen que la señal no
  esté abortada. cancelCurrent() conserva la identidad del ticket para
  permitir un único aviso de cancelación, pero no mantiene viva la capacidad
  de ejecutar trabajo.
- La cadena de promesa original permanece observada; sus valores y rechazos
  tardíos no pueden volver a la ruta de commit.

## Semántica

- Cancelar la respuesta no cambia el progreso ni las autorizaciones editoriales.
- La cancelación no genera una respuesta narrativa parcial.
- Un ticket supersedido no puede añadir mensajes ni limpiar el dispatch de un
  turno posterior.
- La UI conserva su aviso de cancelación y el finally solo libera el estado
  de carga si el ticket todavía es propietario de la sesión.
- No se garantiza detener físicamente un trabajo remoto si un adaptador ignora
  AbortSignal; sí se garantiza que su resultado tardío no se presenta.

## Pruebas

conversationTurnOperation.test.ts cubre éxito bajo ticket vigente, cancelación
del lector durante una promesa no cooperativa, rechazo de tickets ya
cancelados antes del despacho, invalidados, supersesión por un turno nuevo y observación de rechazos tardíos.

La validación de CI debe incluir esta suite, las pruebas de sesión/cancelación
de proveedor y TypeScript estricto incluyendo HoidScreen.tsx.

## Límites

- No añade SDKs ni proveedores.
- No modifica el payload del proveedor ni transporta progreso, permisos,
  evidencias o contenido EPUB.
- No cambia el host exact-unit, los filtros anti-spoiler ni el ledger.
- No habilita generación narrativa de producción.
- No lee, copia ni sube contenido protegido de los EPUB privados.

## Aislamiento

- Base: feat/hoid-ia-core-run462.
- Rama: feat/hoid-ia-core-run463.
- Rama creada desde el HEAD exacto de Run 462.
- Sin auto-merge ni fusión; main no es destino de escritura.
