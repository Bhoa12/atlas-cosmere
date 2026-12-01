# Hoid IA — adaptador de sink para explicaciones estructuradas

## Objetivo

Run 451 conecta el documento de explicación de Run 450 con el sink de revisión del puente narrativo de Run 449. La UI recibe un documento estructurado con clases epistemológicas y citas reducidas, no el objeto interno completo de respuesta.

## Flujo

1. createHoidTrustedNarrativeGraphAnswerSession() crea una sesión de revisión desde un preview editorial autorizado.
2. El proveedor solo elige un índice de camino visible; no aporta prosa ni identificadores.
3. answerReviewPath() vuelve a comprobar el grafo y entrega la selección al HoidTrustedExactUnitAnswerHost.
4. El host verifica bundle, registro, checkpoint, progreso y dependencias exact-unit antes de la presentación síncrona.
5. El bridge comprueba que la respuesta coincide exactamente con el camino revisado.
6. createHoidNarrativeExplanationReviewSink() transforma la respuesta aceptada mediante buildHoidNarrativeExplanationReviewDocument() y entrega el documento a la UI revisora.

## Contrato de UI

HoidNarrativeExplanationReviewPort expone dos operaciones:

- present(document, permit) recibe el documento inmutable y el permiso emitido por el host.
- clear(reason) elimina la presentación cuando el host invalida progreso, confianza o bundle.

El adaptador no almacena respuestas, progreso, permisos ni texto después de la llamada. Captura los métodos del puerto como referencias de función al crearse para evitar que una sustitución posterior cambie el destino.

## Fallo seguro

- Un puerto con getters, métodos ausentes o forma no válida se rechaza al crear el adaptador.
- Un permiso debe tener exactamente cuatro campos y fingerprints SHA-256 canónicos.
- Un answer que no pueda convertirse en documento completo no se presenta parcialmente.
- Si el formateo falla, el adaptador limpia la UI y lanza un error para que el host devuelva presentation-sink-failed en vez de informar una presentación satisfactoria.
- Si el renderer falla, se limpia la UI y el error se propaga al host.
- Las invalidaciones del host se reenvían al puerto de UI.

## Frontera de autoridad

Este adaptador implementa HoidNarrativeGraphReviewSink, pero no es una autoridad de autorización. La marca privada WeakSet solo identifica adaptadores creados por este módulo; no convierte una llamada directa en una respuesta autorizada.

La única ruta prevista es pasar el sink a session.answerReviewPath(). Ese método utiliza el host exact-unit, que realiza las comprobaciones de confianza y progreso. No se debe invocar presentReviewOnly() directamente desde una UI ni desde un proveedor.

El permiso se valida estructuralmente, pero su autenticidad procede del host. El documento sigue marcado como review-only y productionActivation: not-activated.

## Privacidad y spoilers

La UI recibe únicamente:
- texto de segmentos ya aceptados por el runtime;
- clase epistemológica y tipo de afirmación;
- índices de citas;
- bookId, número de capítulo, ordinal y marca de etiqueta ambigua.

No recibe IDs de evidencia o entidad, IDs de unidad, fingerprints de capítulo, localizadores EPUB, referencias de primera aparición segura ni umbrales de desbloqueo.

No se vuelve a calcular ni ampliar la autorización. Si el progreso cambia, el host limpia la presentación. El adaptador no puede desbloquear capítulos ni cambiar el cursor.

## Proveedores

El módulo no importa SDK, no realiza red y no llama a modelos. El proveedor sigue limitado a elegir un camino de la vista reducida. La generación de prosa no se ha habilitado en este flujo.

## Recomendaciones

Las recomendaciones adaptativas existentes siguen siendo una proyección independiente del ledger exact-unit y de rutas curadas firmadas. Este sink no inventa recomendaciones ni las adjunta al documento de explicación. La composición conjunta de explicación y recomendaciones requerirá un contrato que vincule ambos resultados al mismo fingerprint de progreso y que vuelva a validar la autorización de las rutas.

## Pruebas

Los fixtures son sintéticos. Se cubren:
- adaptación del contrato bridge → documento;
- preservación de clases y citas exactas;
- ausencia de identificadores internos;
- rechazo de permisos malformados o con campos adicionales;
- rechazo de answers que no puedan formatearse;
- getters hostiles;
- errores del renderer;
- propagación de invalidaciones;
- marca privada del adaptador;
- puertos basados en clases;
- inmutabilidad del documento.

No se leen, copian ni suben pasajes EPUB/XHTML protegidos ni se añaden afirmaciones canónicas.