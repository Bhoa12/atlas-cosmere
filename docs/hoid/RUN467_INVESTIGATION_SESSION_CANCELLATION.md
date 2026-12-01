# Run 467 — cancelación de sesiones de investigación

## Hallazgo

La sesión de investigación conservaba un ticket de identidad para impedir que una
respuesta antigua registrase temas completados o filtrase preguntas de seguimiento.
Sin embargo, el ticket no tenía un ciclo de cancelación propio. La cancelación de la
respuesta revocaba la sesión conversacional, pero dejaba viva la autoridad local de
investigación hasta que llegase otra pregunta o se reiniciase la pantalla.

## Cambios

- Cada ticket de `HoidInvestigationSession` posee un `AbortSignal` efímero.
- `begin()` aborta el ticket anterior antes de emitir uno nuevo.
- `cancelCurrent()` revoca el ticket activo sin borrar el historial completado de
  la sesión de pantalla.
- `reset()` aborta el ticket activo y elimina el historial efímero.
- `isCurrent()` exige identidad exacta y una señal no abortada.
- El botón de cancelar respuesta revoca también el ticket de investigación.
- La ruta de asentamiento de una respuesta cancelada revoca únicamente el ticket
  que todavía pertenece a esa respuesta; una respuesta antigua no puede cancelar
  una investigación posterior.

## Datos y autoridad

La señal y el ticket permanecen en memoria. No se serializan ni se envían a ningún
proveedor. El historial conserva únicamente fingerprints, dominio, tema, revisión
y fingerprint del progreso, fingerprint del ámbito y secuencia. No guarda nombres,
preguntas, respuestas, citas, IDs de evidencia, localizadores EPUB ni texto fuente.

Cancelar una investigación no elimina las investigaciones ya completadas durante
la sesión de pantalla; solo impide que la operación activa registre resultados o
publique preguntas de seguimiento. Un cambio de progreso, cambio de ámbito o
desmontaje ejecuta `reset()` y elimina el historial efímero.

La autorización anti-spoiler continúa dependiendo del progreso canónico y de la
validación editorial. El ticket de investigación no concede permisos narrativos.

## Pruebas

- Un nuevo turno aborta el ticket anterior.
- La cancelación revoca el ticket activo y bloquea `recordCompleted` /
  `filterSuggestions` para ese ticket.
- La cancelación conserva el historial completado, mientras `reset()` lo limpia.
- Los tickets falsificados se rechazan sin evaluar getters.

## Límites

El `AbortSignal` de esta sesión revoca autoridad local de registro y presentación.
No sustituye la señal de transporte del proveedor; esa cancelación sigue siendo
responsabilidad de la sesión conversacional y de la frontera del proveedor.

No se inspeccionan ni se incorporan EPUB, XHTML o pasajes protegidos.
