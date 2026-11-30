# Hoid IA — grafo narrativo exact-unit

## Propósito

Este módulo construye una proyección bipartita de conocimiento narrativo a partir de paquetes de afirmaciones editoriales exact-unit firmados. Sirve como índice de recuperación y contexto para explicaciones; no es una autoridad nueva de progreso, aprobación o publicación.

No se incluyen datos narrativos reales en el repositorio. Los fixtures de la suite son sintéticos.

El repositorio ya contiene `knowledgeGraph.ts` y `knowledgeGraphQuery.ts`, una ruta histórica basada en el cursor numérico y en el registro editorial local. Este módulo no duplica ni sustituye esa autoridad: introduce una proyección de recuperación separada, basada en referencias exact-unit y alias efímeros. No está conectada a la pantalla de conversación ni debe tratarse como ruta de producción hasta que el composition host la integre y la vuelva a validar.

## Flujo de confianza

1. Verificar cada paquete con `verifyHoidExactUnitClaimSignatures`, el registro raíz-firmado vigente, el contexto de revisión y el verificador Ed25519 del host.
2. Refrescar el ledger duradero mediante `HoidUnitProgressCoordinator`.
3. Para cada afirmación, exigir que **todas** sus evidencias superen `authorizeHoidExactUnitEvidence`: origen, primera aparición segura y unidad de desbloqueo.
4. Si una sola evidencia está bloqueada, se omite la afirmación completa. No se conserva una parte de su subgrafo.
5. Detectar identidades de evidencia reutilizadas con contenido o políticas distintos; la colisión bloquea toda la proyección.
6. Volver a leer el ledger antes de devolver el resultado. Si la revisión o cualquier posición cambió, descartar el grafo.

Las dependencias entre obras son acumulativas. El orden de progreso local no se interpreta como cronología del Cosmere ni sustituye un requisito de otra obra.

## Modelo del grafo

El grafo es deliberadamente bipartito:

- **Evidence nodes** contienen el tipo de conocimiento, alias editoriales y un resumen original.
- **Claim nodes** contienen una afirmación editorial aprobada, su intención y, cuando existe, su categoría epistemológica.
- **supports-claim** conecta cada evidencia con la afirmación que respalda.
- **references-entity** conecta una afirmación con las evidencias que su claim firmado identifica como entidades.

No se infieren aristas directas entre personajes, lugares u objetos. Una relación entre entidades solo puede expresarse mediante una afirmación editorial revisada; el grafo no deduce parentescos, causalidad, cronología ni equivalencias a partir de la coaparición.

## Frontera con proveedores

El host entrega al proveedor únicamente `projection.toProviderView()`. La vista usa alias efímeros (`e0`, `c0`) y no contiene:

- IDs reales de claims o evidencias;
- IDs de obra, capítulo, unidad o localizador;
- hashes de fuente, edición o resumen;
- revisores, claves, firmas ni revisión del registro de confianza;
- recuentos de claims bloqueados o detalles de rutas ocultas.

El proveedor solo puede devolver alias de claims. El host los resuelve con `resolveSelectedClaimAliases`; los alias de evidencias no tienen un resolver expuesto. Los IDs de claims resultantes son internos y deben enviarse al runtime de respuestas exact-unit, que vuelve a validar firma, evidencia, desbloqueo y progreso antes de presentar cualquier respuesta.

La vista del grafo no debe convertirse directamente en una respuesta visible ni en una fuente de citas. Es una ayuda de recuperación, no una autorización final.

## Estados y fallo seguro

- `ready`: existe una proyección de claims completamente desbloqueados.
- `withheld/no-visible-claims`: no hay contenido que pueda mostrarse. No se informa cuántos claims existen ni por qué están bloqueados.
- `withheld/progress-changed`: el progreso cambió durante la operación; se descarta la proyección.
- `blocked/signature-verification-failed`: no se acepta ningún paquete.
- `blocked/progress-unavailable` o `invalid-progress`: no se crea el grafo.
- `blocked/conflicting-evidence-identity`: una identidad reutilizada tiene contenido o política diferente.
- `blocked/internal-error`: una dependencia lanza una excepción; no se devuelve una proyección parcial.

No hay fallback a números de capítulo, progreso no autenticado, evidencia sin firma ni aprobación implícita.

## Consultas dirigidas

Run 448 añade recorridos dirigidos y acotados entre nodos de entidad visibles. La consulta refresca el ledger antes y después, devuelve únicamente alias opacos y obliga a resolver los claims en el host para volver a validarlos con el runtime exact-unit. El contrato, los límites y los fallos seguros están descritos en [NARRATIVE_GRAPH_QUERY.md](./NARRATIVE_GRAPH_QUERY.md).

## Separación de responsabilidades

- El ledger de Atlas sigue siendo la única autoridad de progreso.
- El registro Ed25519 y el flujo editorial siguen siendo las autoridades de confianza.
- El runtime `HoidTrustedExactUnitAnswerHost` sigue siendo la autoridad de respuestas y citas.
- La verificación de este módulo autentica la firma individual de cada paquete exact-unit, pero no sustituye el quorum de revisión del bundle editorial ni la autorización protegida de promoción. La composición de producción debe exigir ambos controles y suministrar paquetes procedentes del bundle promovido; mientras esa integración no exista, esta proyección permanece en staging.
- Este grafo no promueve borradores, no escribe claims, no cambia cursores y no desbloquea obras.
- No importa SDKs de modelos, clientes de red, SQLite ni módulos de Expo.

## Validación

`narrativeKnowledgeGraph.test.ts` cubre:

1. Proyección firmada y desbloqueada con alias opacos.
2. Bloqueo hasta completar la unidad exacta de unlock.
3. Requisitos acumulativos entre obras.
4. Rechazo de identidades de evidencia en conflicto.
5. Descarte si el progreso cambia durante la proyección.
6. Rechazo de firmas de revisor alteradas.
7. Proyección determinista aunque cambie el orden de entrada de los paquetes.
8. Fallo cerrado cuando el coordinador de progreso lanza una excepción.

Los tests usan claves efímeras y contenido ficticio. No representan aprobaciones, entidades ni hechos canónicos del Cosmere.
