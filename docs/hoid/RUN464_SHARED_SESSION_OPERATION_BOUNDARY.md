# Run 464 — frontera compartida para operaciones de sesión

## Objetivo

Unificar la semántica de cancelación de las dos familias de operaciones asíncronas
que presenta Hoid en pantalla: turnos conversacionales y solicitudes de
recomendaciones. Ambas deben comprobar la identidad exacta de su ticket antes
del despacho y después de cada operación asíncrona.

## Implementación

`src/hoid/sessionOperation.ts` introduce
`awaitHoidSessionOperation(session, ticket, operation)`.

El contrato requiere únicamente:

- Una sesión de confianza con `isCurrent(ticket)`.
- Un ticket de sesión con un `AbortSignal` privado.
- Una operación diferida que no recibe el ticket ni permisos adicionales.

La función:

1. Rechaza tickets obsoletos o ya cancelados antes del despacho.
2. Espera usando `awaitHoidOperationWithSignal`.
3. Libera la espera de la UI ante cancelación aunque el adaptador no coopere.
4. Mantiene observados los resultados y rechazos tardíos.
5. Vuelve a comprobar la identidad exacta después de resolver.

`awaitHoidConversationTurnOperation` queda como wrapper compatible para la
sesión conversacional existente. La pantalla utiliza la misma frontera en las
lecturas de progreso, el gateway temático y el presentador confiable de
recomendaciones temáticas.

## Garantías

- Una recomendación cancelada o supersedida no puede llegar al estado visible.
- El ticket de una sesión no puede utilizarse en otra.
- El progreso se sigue leyendo desde el coordinador autoritativo.
- La validación de frescura y las autorizaciones editoriales siguen siendo
  independientes y se vuelven a comprobar antes de presentar recomendaciones.
- No se envían tickets, progreso adicional ni permisos al proveedor.
- No se modifican el ledger, los checkpoints ni las fuentes editoriales.

## Límites

Si una operación local o remota ignora su `AbortSignal`, la frontera no puede
garantizar que su trabajo físico se detenga. Sí garantiza que su resultado
tardío no se devuelve a la ruta de commit de la interfaz y que los rechazos
tardíos quedan observados.

## Pruebas

`sessionOperation.test.ts` cubre sesiones conversacionales y de
recomendaciones, cancelación previa y activa, supersesión, tickets falsificados,
errores síncronos y rechazos tardíos.

La suite existente de `conversationTurnOperation` permanece como regresión
del wrapper público. La suite de `recommendationRequestSession` conserva la
validación del ciclo de vida y la liberación del slot.
