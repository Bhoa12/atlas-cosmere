# Hoid IA — composición de turno con progreso compartido

## Objetivo

trustedReaderTurnComposition conecta una explicación exact-unit de revisión con las recomendaciones adaptativas del lector. Ambas se presentan juntas únicamente cuando el permiso final del host de respuestas identifica la misma revisión y huella de progreso que autorizó las recomendaciones.

La composición es provider-neutral, metadata-only y review-only. No es una autoridad editorial, no crea afirmaciones, no decide qué evidencia está desbloqueada y no activa conocimiento de producción.

## Flujo

1. La aplicación obtiene una instancia branded de HoidTrustedAdaptiveReadingRecommendationScreenPort.
2. prepare() solicita una proyección fresca. El puerto cursor-backed vuelve a leer el ledger durable, lo valida como progreso exact-unit v3 y revalida el estado antes de devolverla.
3. La composición conserva la revisión y huella únicamente en los WeakMaps privados del puerto de recomendaciones. No copia esos valores al documento de UI.
4. Devuelve un HoidNarrativeGraphReviewSink construido sobre el formateador de explicaciones de Run 450.
5. La aplicación pasa ese sink exclusivamente a answerReviewPath() de una sesión real creada por createHoidTrustedNarrativeGraphAnswerSession().
6. El host exact-unit revalida paquete firmado, registro de confianza, checkpoint, progreso, fuentes, primera aparición segura, desbloqueos y dependencias de spoilers.
7. En el handoff síncrono final, el sink compara progressRevision y progressFingerprint del permiso con el binding privado de la proyección de recomendaciones.
8. Si ambos coinciden, presenta un único documento inmutable. Si no coinciden, limpia el turno y rechaza la presentación.

## Contrato de UI

HoidTrustedReaderTurnReviewPort ofrece dos métodos síncronos:

- present(turnId, document): recibe explicación, clases epistemológicas, citas reducidas y recomendaciones visibles.
- clear(turnId, reason): elimina exclusivamente el turno asociado cuando el host invalida progreso, confianza, paquete o contexto.

El documento incluye mode: review-only, productionActivation: not-activated y productionWritePerformed: false.

La UI no recibe:
- huellas ni revisiones de progreso;
- permisos de presentación o fingerprints del registro de confianza;
- IDs de claims, evidencias o entidades;
- IDs de unidades, localizadores EPUB o políticas de desbloqueo.

El turnId es un identificador efímero de presentación, no una identidad de usuario ni una clave de persistencia.

## Cancelación y ciclo de vida

- Solo se permite una preparación simultánea por composición.
- Una preparación nueva invalida cualquier sink anterior que todavía no haya presentado.
- Una señal abortada, un cambio de progreso o una proyección no branded se resuelven con abstención.
- dispose() invalida preparaciones pendientes, limpia los turnos activos y dispone el puerto de recomendaciones.
- Las invalidaciones posteriores del host se reenvían al turnId original, sin borrar otros turnos.

## Límites deliberados

- El módulo no llama a proveedores.
- No genera prosa ni reescribe segmentos editoriales.
- No deriva orden de lectura global a partir del catálogo bibliográfico.
- Las obras siguientes solo pueden proceder de rutas curadas firmadas que ya superaron la autoridad existente.
- La selección de otra obra sigue siendo manual.
- No lee ni copia EPUB/XHTML y no incorpora texto protegido.
- Los fixtures de pruebas son sintéticos y no representan hechos canónicos.

## Integración

La composición está preparada para ser consumida por la capa de aplicación que crea la sesión trusted graph. No se conecta a HoidScreen ni al bootstrap de producción en esta ejecución: el puente narrativo sigue en staging/revisión y la activación editorial de producción permanece deshabilitada.

La secuencia de integración permitida es:

prepare() → session.answerReviewPath(pathIndex, host, request, sink).

Nunca se debe llamar directamente a sink.presentReviewOnly() desde la UI, un proveedor o una ruta de conversación no trusted.

## Validación

El workflow focalizado ejecuta:
- composición de turno y binding de progreso;
- puerto adaptativo y cursor-backed;
- sink y documento de explicación;
- puente trusted graph;
- host exact-unit;
- TypeScript estricto y diff whitespace.

La prueba crítica cambia deliberadamente la revisión o la huella entre la preparación de recomendaciones y la presentación final. En ambos casos, la explicación y las recomendaciones se retiran juntas.
