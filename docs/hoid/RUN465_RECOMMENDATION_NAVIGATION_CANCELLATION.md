# Run 465 — cancelación con ticket exacto para itinerarios y navegación

## Objetivo

Extender la frontera compartida de operaciones de sesión de Run 464 a las dos
rutas de recomendación que todavía mantenían controladores y generaciones
locales independientes:

- presentación de itinerarios editoriales curados;
- apertura local de un capítulo recomendado mediante un cursor y localizador
  de edición verificados.

Cada flujo dispone ahora de una sesión de un solo propietario. No comparten
tickets entre sí ni con las sesiones conversacionales o temáticas.

## Implementación

`HoidScreen` crea dos instancias independientes de
`createHoidRecommendationRequestSession()`:

- `curatedPathRequestSession` para el puerto editorial de itinerarios;
- `readerNavigationSession` para el puerto local de lectura.

Ambas operaciones pasan por
`awaitHoidSessionOperation(session, ticket, operation)`.

### Itinerarios curados

- El host recibe únicamente el `AbortSignal` del ticket de la solicitud.
- La presentación y la segunda lectura durable del progreso se esperan a través
  de la frontera compartida.
- La identidad exacta se comprueba después de cada `await`.
- La generación de proyección se conserva como vínculo de presentación; no
  sustituye a la identidad del ticket.
- La cancelación invalida el ticket antes de publicar la abstención de UI.
- Un cambio de progreso, de puerto confiable o el desmontaje invalida la sesión.

### Navegación al lector

- Cada apertura obtiene un ticket exclusivo.
- `openHoidRecommendationChapter` recibe el `AbortSignal` del ticket,
  nunca el objeto de ticket.
- La espera completa queda protegida por la frontera compartida.
- Cambiar o retirar la capacidad del lector invalida cualquier apertura activa.
- Cambios de progreso y desmontaje también invalidan la sesión.
- Una confirmación tardía del lector no puede actualizar el estado de pantalla.

## Garantías

- Los tickets de itinerarios y navegación son capacidades independientes.
- Una operación cancelada o invalidada no puede hacer commit en React.
- Las operaciones no cooperativas pueden terminar internamente, pero sus
  resultados y rechazos tardíos permanecen observados y descartados.
- La frescura del progreso, la firma editorial, la identidad de edición y el
  localizador verificado se siguen comprobando en sus fronteras existentes.
- La navegación no modifica el ledger de progreso.
- No se envían tickets, cursores, permisos, evidencias ni contenido EPUB a
  proveedores.

## Pruebas

`recommendationScreenOperation.test.ts` cubre:

1. Cancelación de una presentación de itinerario no cooperativa.
2. Invalidación por progreso durante una apertura del lector.
3. Rechazo de reutilización de un ticket de itinerarios en navegación.
4. Observación de un rechazo tardío tras cancelar la apertura.

La suite compartida de Run 464 permanece como regresión para conversación y
recomendaciones temáticas.

## Límites

`AbortSignal` permite solicitar cancelación al adaptador. Si un lector
local o servicio host ignora la señal, no se puede garantizar que el trabajo
físico termine inmediatamente. La frontera sí impide que su resultado tardío
llegue a la presentación.

Este cambio no activa itinerarios nuevos ni amplía el catálogo de lectura. Solo
endurece el ciclo de vida de capacidades ya existentes.
