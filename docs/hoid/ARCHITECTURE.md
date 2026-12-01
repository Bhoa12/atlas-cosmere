# Hoid IA: arquitectura y política de seguridad

## Objetivo

Hoid adapta explicaciones y recomendaciones al progreso real de lectura sin revelar información posterior. La seguridad frente a spoilers es una frontera del sistema, no una instrucción opcional para el modelo.

## Flujo de confianza

1. Validar la petición y el progreso de lectura.
2. Resolver el contexto permitido por obra y capítulo.
3. Recuperar únicamente metadatos y resúmenes originales autorizados.
4. Crear una instantánea aislada del contexto para el proveedor.
5. Ejecutar el proveedor detrás de un contrato y un límite temporal.
6. Validar la salida en tiempo de ejecución.
7. Aplicar filtros anti-spoiler a la salida.
8. Fallar de forma conservadora si cualquier frontera no puede garantizarse.

Un proveedor nunca decide qué conocimiento está desbloqueado.

## Contratos desacoplados

La capa de aplicación debe depender de interfaces propias para generación, recuperación y filtrado. Las implementaciones concretas de SDK o modelos viven en adaptadores. Esto permite sustituir proveedor, usar un proveedor local o desactivar generación remota sin cambiar las reglas de progreso.

## Catálogo de fuentes

Las fuentes privadas se representan mediante metadatos de obras, estructura de lectura y puntos de desbloqueo. El catálogo conocido incluye la bibliografía aportada por el usuario para Mistborn, Nalthis, Sel, Arena Blanca, las novelas independientes, Arcanum ilimitado y Roshar, incluidas sus novelas principales, Danzante del Filo y Esquirla del amanecer.

No se debe copiar ni subir texto íntegro protegido. Los resúmenes usados por Hoid deben ser originales y respaldados por una fuente accesible. Si un pasaje no está disponible, el sistema debe expresarlo como una limitación y no inventar hechos.

## Política fail-closed

Ante progreso ambiguo, catálogo inconsistente, recuperación no autorizada, salida malformada, timeout o detección de posible spoiler, Hoid debe rechazar o degradar la respuesta en lugar de completar información con una suposición.

## Respuestas adaptadas al progreso

La respuesta debe distinguir entre tres situaciones:

- **Explicación autorizada:** puede responder con el contexto desbloqueado por el lector.
- **Información todavía bloqueada:** debe negarse de forma breve y ofrecer una explicación alternativa basada únicamente en conocimiento ya desbloqueado.
- **Contexto insuficiente o no verificable:** debe reconocer la limitación en vez de completar huecos con hechos supuestos.

Las recomendaciones siguen exactamente la misma política de autorización. Una recomendación no puede insinuar que existe una revelación, personaje, acontecimiento o giro posterior si ese conocimiento no está desbloqueado.

## Política de procedencia

Cada resumen o entrada de conocimiento incorporada al catálogo debe poder asociarse a:

- una obra y, cuando corresponda, un capítulo o punto de lectura;
- el nivel de desbloqueo necesario para usarla;
- una indicación de que es un resumen o metadato original, no texto copiado de una fuente protegida;
- una fuente accesible o una limitación explícita cuando la verificación no sea posible.

La ausencia de acceso a un pasaje nunca se compensa con una invención. El catálogo debe preferir omitir una entrada antes que afirmar un hecho narrativo no respaldado.

## Pruebas mínimas

Las pruebas deben cubrir:

- límites exactos de capítulo y obra;
- conocimiento bloqueado y permitido;
- mutación del estado externo durante una llamada asíncrona;
- proveedores lentos, fallidos o con salida malformada;
- ofuscación Unicode en términos bloqueados;
- aislamiento entre solicitudes;
- ausencia de dependencias directas del dominio hacia SDK concretos;
- respuestas y recomendaciones que degraden de forma segura cuando el contexto no esté verificado.

## Recomendaciones

Las recomendaciones deben usar el mismo contexto autorizado que las explicaciones. Nunca deben sugerir acontecimientos, personajes o revelaciones posteriores como si fueran conocimiento del lector.

La implementación actual separa dos casos: reanudar una unidad ya abierta desde el cursor duradero de Atlas y recomendar otra obra únicamente mediante rutas curadas firmadas, con evidencias exact-unit y progreso revalidado. Las preferencias locales solo ordenan o limitan rutas ya autorizadas. La descripción de ese flujo, sus límites de producción y las suites de regresión está en [ADAPTIVE_RECOMMENDATION_ARCHITECTURE.md](./ADAPTIVE_RECOMMENDATION_ARCHITECTURE.md).

El índice narrativo bipartito basado en claims exact-unit firmados se describe en [NARRATIVE_KNOWLEDGE_GRAPH.md](./NARRATIVE_KNOWLEDGE_GRAPH.md). Las consultas dirigidas, sus límites y su condición de staging están en [NARRATIVE_GRAPH_QUERY.md](./NARRATIVE_GRAPH_QUERY.md). La proyección oculta claims hasta que todas sus evidencias superan origen, primera aparición segura y unlock; los alias del proveedor se resuelven internamente y cualquier selección vuelve a pasar por el runtime exact-unit antes de presentarse.


## Puente de explicación desde el grafo revisado

Run 449 añade `trustedNarrativeGraphAnswerBridge.ts`, una composición de revisión que solo acepta previews emitidos por el gate de quorum completo. El contexto enviado al proveedor se reduce a los nodos y aristas de los caminos visibles de la consulta; no incluye el resto del grafo ni IDs reales, localizadores, hashes o metadatos de confianza.

El proveedor solo puede devolver un índice de camino. El host resuelve los alias internamente y usa `HoidTrustedExactUnitAnswerHost.prepareWithSelector()` para seleccionar exactamente las afirmaciones de ese camino. El runtime vuelve a validar firmas, candidatos, profundidad, progreso, fuentes, primera aparición segura y dependencias de spoilers. Antes de mostrar nada, un sink exclusivo de revisión comprueba que el texto, el conjunto, las categorías y los IDs de evidencia, entidades referenciadas y citas de las afirmaciones coincidan exactamente con la proyección revisada. El runtime conserva el orden canónico de los IDs; el contexto de proveedor mantiene el orden dirigido del camino.

Este puente no genera prosa libre, no modifica progreso y no activa conocimiento de producción. Su salida se dirige a un sink de revisión explícito; no debe conectarse a la pantalla de lectura de producción. Véase [TRUSTED_GRAPH_ANSWER_BRIDGE.md](./TRUSTED_GRAPH_ANSWER_BRIDGE.md).


## Documento estructurado de explicación — Run 450

Run 450 añade `narrativeExplanationDocument.ts` como formateador de revisión posterior al runtime exact-unit. Conserva literalmente las afirmaciones aprobadas y separa `editorial-claim`, `interpretation`, `theory` y `unclassified`. Una afirmación editorial revisada no se etiqueta como verdad incontrovertible; las teorías permanecen explícitamente como teorías.

Las citas visibles se reducen a obra, capítulo, ordinal y marca de ambigüedad. Las referencias de origen, primera aparición segura y desbloqueo se revalidan contra el manifiesto; solo se muestra la referencia de origen. IDs de evidencia, IDs de unidad, fingerprints, localizadores y referencias internas de desbloqueo no aparecen en el documento.

Este módulo es un formateador, no una autoridad de autorización. Solo debe invocarse desde un sink después de que el host exact-unit haya aceptado el answer y el permit. Su resultado permanece en review-only y no está conectado a producción. Véase [NARRATIVE_EXPLANATION_DOCUMENT.md](./NARRATIVE_EXPLANATION_DOCUMENT.md).

## Sink de revisión de explicaciones — Run 451

Run 451 añade `narrativeExplanationReviewSink.ts` para conectar el documento estructurado de Run 450 con el contrato de revisión de `trustedNarrativeGraphAnswerBridge.ts`. El adaptador entrega a la UI únicamente el documento inmutable con segmentos epistemológicos y citas reducidas; no entrega el answer interno completo.

La ruta prevista es: preview editorial con quorum → consulta del grafo → selección de camino → `HoidTrustedExactUnitAnswerHost` → comprobación de coincidencia con el camino → formateador de explicación → puerto UI de revisión. El host conserva la autoridad sobre bundle, registro, checkpoint, progreso y dependencias exact-unit.

El adaptador valida la forma exacta del permiso y el documento completo. Si el permiso o el documento son inválidos, limpia el destino y lanza un error para que el host no informe una presentación satisfactoria. Si el renderer falla, también limpia y propaga el error. Las invalidaciones del host se reenvían al puerto de UI.

La marca privada WeakSet identifica únicamente adaptadores creados por este módulo; no es una capability de autorización. El adaptador no debe invocarse directamente desde la UI ni desde un proveedor. Solo debe entregarse a `session.answerReviewPath()`, que ejecuta la comprobación exact-unit antes de llamar al sink.

El documento sigue en review-only y no está conectado a producción. Las recomendaciones adaptativas permanecen como proyección independiente del ledger exact-unit y de rutas curadas firmadas; no se adjuntan hasta que una composición futura pueda demostrar que explicación y recomendaciones corresponden al mismo fingerprint de progreso. Véase [NARRATIVE_EXPLANATION_REVIEW_SINK.md](./NARRATIVE_EXPLANATION_REVIEW_SINK.md).


## Composición de turno con progreso compartido — Run 452

Run 452 añade trustedReaderTurnComposition.ts para combinar el documento de explicación de Run 450/451 con la proyección adaptativa de lectura. La composición prepara primero las recomendaciones y crea un sink de revisión por turno. En el handoff final, compara la revisión y fingerprint del permiso exact-unit con el binding privado de la proyección de recomendaciones.

Si el progreso cambia entre ambas operaciones, no se presenta ninguna combinación parcial: el sink limpia el turno y rechaza el documento. La UI recibe la explicación y las recomendaciones en un único documento inmutable, sin permisos, fingerprints, IDs de evidencia, IDs de unidad ni localizadores EPUB.

El sink devuelto debe entregarse exclusivamente a HoidTrustedNarrativeGraphAnswerSession.answerReviewPath(). No constituye una autoridad de autorización y no debe invocarse directamente desde la UI ni desde un proveedor. Cada turno tiene un identificador efímero propio para que una invalidación antigua no borre otro turno. dispose() limpia los turnos activos y revoca preparaciones pendientes.

La composición permanece en review-only. No se conecta a HoidScreen, no modifica el ledger, no genera afirmaciones y no activa producción. Véase TRUSTED_READER_TURN_COMPOSITION.md.


## Foco de lectura exact-unit — Run 453

Run 453 añade `exactUnitReadingFocus.ts` para proyectar el ledger v3 en metadatos de foco por obra y unidad exacta. A diferencia del foco numérico v2, conserva el ordinal de la unidad junto al número de capítulo y marca explícitamente las etiquetas repetidas. La resolución exige selección explícita cuando hay varias obras activas y solo acepta cursores dentro del prefijo ordinal contiguo verificado.

La validación vuelve a comprobar el ledger, la obra activa, la edición, el manifiesto y la identidad del progreso. La proyección no incluye cursores, localizadores EPUB, hashes de navegación, IDs de evidencia ni texto narrativo; `authorizationEffect` permanece en `none`. El host exact-unit sigue siendo la única autoridad para claims, citas y desbloqueos.

La implementación v3 no sustituye todavía el foco v2 de la pantalla actual. Es una frontera de dominio preparada para cuando el adaptador de progreso duradero de la aplicación exponga el ledger v3. Los capítulos repetidos o los volúmenes sin segmentación verificada se retienen si falta cualquier ordinal anterior. Véase [EXACT_UNIT_READING_FOCUS.md](./EXACT_UNIT_READING_FOCUS.md).


## Coordinación del foco exact-unit — Run 454

Run 454 añade `exactUnitReadingFocusCoordinator.ts`, que conecta el resolvedor puro de Run 453 con `HoidUnitProgressCoordinator`. Cada actualización vuelve a leer el ledger v3 durable; si hay varias obras activas exige selección explícita. Los eventos de progreso invalidan inmediatamente el foco visible y el consumidor debe refrescar antes de reutilizarlo.

La proyección de aplicación omite fingerprints de progreso, IDs de manifiesto/edición, cursores, localizadores EPUB y evidencias. Mantiene obra, capítulo visible, ordinal exacto, ambigüedad y prefijo completado. `authorizationEffect` permanece en `none`; la composición no puede desbloquear conocimiento ni sustituir al host exact-unit.

`expoUnitProgressCoordinator.ts` crea un runtime nativo único reutilizando `getExpoHoidDatabase()`. La mera construcción no lee ni migra progreso. El primer `refresh()` explícito puede ejecutar la migración atómica v2→v3 ya implementada. El runtime todavía no está conectado a la pantalla de producción. Véase [EXACT_UNIT_READING_FOCUS_RUNTIME.md](./EXACT_UNIT_READING_FOCUS_RUNTIME.md).


## Contexto conversacional exact-unit — Run 455

Run 455 añade `exactUnitConversationContext.ts`, una sesión conversacional provider-neutral fijada a una obra elegida explícitamente y al foco exact-unit v3. La sesión refresca el ledger antes de preparar cada nuevo turno y proyecta solo libro, capítulo visible, ordinal, ambigüedad y prefijo completado. Un turno es una capability efímera en memoria, ligada al snapshot de foco que la creó; los cambios de progreso, otro refresh o el disposal la invalidan.

El contexto no es un permiso narrativo. Solo su scope canónico de una obra puede pasar a la frontera de retrieval; el foco completo permanece en la aplicación y nunca debe incluirse en un prompt de proveedor. El host exact-unit vuelve a autorizar claims, citas y recomendaciones con progreso y evidencias firmadas. El módulo no adapta silenciosamente el binding legado v2 ni habilita comparaciones entre obras: el cross-work requiere una ruta curada explícita. Véase [EXACT_UNIT_CONVERSATION_CONTEXT.md](./EXACT_UNIT_CONVERSATION_CONTEXT.md).

## Proyección local del contexto de lectura en pantalla — Run 456

Run 456 expone el contexto exact-unit que el gateway v3 ya conserva localmente mediante `HoidTrustedConversationScreenPort.getReadingContextSnapshot()`. El adaptador exige el ámbito exacto de las obras citadas por la respuesta y entrega una proyección reducida para la UI: título, estado, capítulo visible, ordinal, ambigüedad de etiqueta, prefijo completado y cobertura del manifiesto.

La proyección descarta revisión y fingerprint de progreso, timestamps, unit IDs, fingerprints de identidad, IDs de manifiesto, evidencias, cursores, localizadores y texto fuente. Si el contexto está ausente, obsoleto, malformado o no cubre todas las obras del ámbito, devuelve `null`; no reconstruye capítulos ni completa posiciones.

`HoidScreen` muestra esta información solo después de una respuesta trusted presentada y de la comparación final del progreso durable. El panel se limpia al iniciar otro turno, cambiar el ámbito, invalidar el progreso, reiniciar la sesión o descartar la procedencia. Es metadato descriptivo con `authorizationEffect: "none"`, nunca un permiso de conocimiento. Véase [CONVERSATION_READING_CONTEXT_DISPLAY.md](./CONVERSATION_READING_CONTEXT_DISPLAY.md).

La integración no activa generación narrativa de producción: `App.tsx` sigue entregando `createBootstrap={null}` a `HoidTrustedScreenHost`. El bootstrap solo podrá habilitarse cuando la aplicación suministre raíces de confianza, registro editorial firmado, paquete de claims firmado, checkpoint anti-rollback y transporte de proveedor mediante los contratos existentes.
