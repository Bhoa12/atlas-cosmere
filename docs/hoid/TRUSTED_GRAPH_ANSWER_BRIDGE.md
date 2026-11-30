# Hoid IA — puente de respuesta para caminos del grafo revisado

## Propósito

Run 449 conecta el grafo exact-unit de staging con el runtime de respuestas exact-unit mediante una composición exclusivamente de revisión. No crea una segunda autoridad narrativa ni convierte una ruta del grafo en una respuesta por sí sola.

## Frontera de entrada

createHoidTrustedNarrativeGraphAnswerSession exige un objeto preview emitido por createHoidTrustedNarrativeKnowledgeGraphPreview. El resultado de preview lleva una marca privada WeakSet; un objeto estructuralmente equivalente no es aceptado.

La sesión también exige el coordinador de progreso y una consulta canónica. La consulta se vuelve a ejecutar antes de resolver un camino; si el progreso cambió, la proyección quedó obsoleta o los caminos ya no coinciden, no se presenta ninguna respuesta.

## Minimización del contexto del proveedor

El proveedor no recibe el preview, la proyección completa ni el objeto de sesión. La aplicación debe enviar únicamente session.providerContext.

Ese contexto contiene:
- nodos de evidencia y afirmación que aparecen en los caminos encontrados;
- aristas exactas de cada camino, sin aristas laterales;
- alias efímeros y opciones numeradas de camino;
- indicador de truncamiento de la consulta.

No contiene IDs reales de claims/evidencias, capítulos, localizadores, hashes, claves, revisores, huellas de progreso ni el número de elementos bloqueados. No se envía prosa del proveedor al sink.

## Selección y respuesta

El proveedor devuelve únicamente un pathIndex. answerReviewPath vuelve a consultar el grafo con el mismo progreso y valida que el camino siga idéntico. Después resuelve los alias de claim dentro del host y crea un selector local determinista.

HoidTrustedExactUnitAnswerHost.prepareWithSelector() carga de nuevo el bundle firmado y el registro de confianza, comprueba el checkpoint anti-rollback y ejecuta el runtime exact-unit. El selector solo puede devolver IDs presentes en los candidatos firmados y no puede superar el presupuesto de profundidad.

Antes de entregar la respuesta, el sink de revisión compara:
- IDs y orden de claims;
- texto exacto de cada claim;
- intención y categoría de afirmación;
- concatenación exacta del texto;
- layout esperado.

Si el bundle cambió y el contenido ya no coincide con el camino que vio el proveedor, el sink lanza una excepción; el host retira la presentación. El runtime sigue siendo responsable de validar todas las evidencias, citas, desbloqueos y dependencias transversales.

## Restricción de producción

La API se llama explícitamente answerReviewPath y requiere HoidNarrativeGraphReviewSink.presentReviewOnly(). El resultado declara productionActivation: not-activated y productionWritePerformed: false.

No debe conectarse a la pantalla normal de lectura ni usarse como sustituto del composition host de producción. Antes de una integración de producción hacen falta:
1. un recibo de activación posterior a la fusión;
2. un registro de conocimiento de producción con revisión monotónica;
3. una composición de pantalla que acepte únicamente ese registro activado;
4. pruebas end-to-end con el paquete editorial promovido.

## Desacoplamiento de proveedores

El puente no importa SDK, red ni tipos de proveedor. El proveedor solo ve una vista de grafo reducida y devuelve un índice entero. Toda resolución de IDs y toda selección de afirmaciones ocurre dentro del host.

## Pruebas

- rechazo de previews y sesiones falsificados;
- selector local que conserva exactamente el orden del camino;
- rechazo de IDs que no estén en el conjunto de candidatos firmado;
- rechazo cuando el presupuesto de profundidad no permite el camino;
- rechazo de IDs duplicados o malformados;
- host exact-unit con selector local y sin fallback al selector configurado;
- rechazo de selectores expuestos mediante getters.

Los fixtures son sintéticos y no representan hechos canónicos del Cosmere.


El runtime canónico ordena los IDs de claims de forma determinista. El sink compara y presenta el conjunto exacto en ese orden canónico; el contexto del proveedor conserva por separado el orden dirigido del camino. La minimización no añade aristas laterales ni otros nodos fuera de los caminos seleccionados.


El puente también conserva en estado privado el conjunto exacto de evidencias de cada claim. El sink compara los IDs de evidencia y las citas de cada segmento con el conjunto que sustentó la proyección revisada; un bundle posterior con el mismo texto pero distinta procedencia no se acepta como si fuera el mismo camino.

El control de identidad incluye también el conjunto de entidades referenciadas por los claims. Así, una afirmación que conserve texto y evidencias pero cambie sus extremos narrativos no puede reutilizarse como si describiera el mismo camino.
