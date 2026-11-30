# Hoid IA — consultas acotadas del grafo narrativo

## Propósito

Run 448 añade consultas dirigidas sobre la proyección exact-unit autenticada. El objetivo es recuperar cadenas de afirmaciones que conecten dos entidades ya visibles para el lector, sin convertir el índice en una autoridad de spoilers ni entregar identificadores internos al proveedor.

## Modelo de consulta

La consulta recibe dos alias de evidencia que deben representar entidades visibles en la proyección:

- alias de origen: nodo evidence con referencedAsEntity=true;
- alias de destino: nodo evidence con referencedAsEntity=true.

El recorrido permitido es estrictamente bipartito y dirigido:

1. evidence → claim mediante supports-claim;
2. claim → evidence mediante references-entity.

Cada claim atravesado cuenta como un salto narrativo. No se admiten aristas directas entre entidades ni inferencias por coaparición.

## Límites

- Profundidad máxima: 4 claims.
- Caminos devueltos como máximo: 5.
- Expansiones máximas por consulta: 4.096.
- Nodos validados como máximo: 8.192.
- Aristas validadas como máximo: 16.384.
- Alias y estructuras deben cumplir el contrato cerrado del provider view.

Si se agota el presupuesto, se descarta la consulta completa. No se devuelve un prefijo de resultados que pueda confundirse con una búsqueda exhaustiva.

## Frescura y autoridad

queryHoidNarrativeKnowledgeGraphProjection exige un objeto de proyección emitido por el constructor autenticado; no acepta copias estructurales. Refresca el ledger duradero antes de consultar y vuelve a refrescarlo después.

Si la revisión o la huella de progreso no coincide con la proyección, el resultado se retira como stale-projection o progress-changed. No se modifica el cursor ni se escribe conocimiento.

## Límite de confianza editorial

La consulta comprueba que la proyección procede del constructor exact-unit firmado, pero no vuelve a ejecutar el quorum del bundle editorial ni la autorización protegida de promoción. Por ello, esta API sigue siendo una capacidad de staging/revisión y no puede conectarse directamente a producción. La composición que la use debe exigir primero el gate de Trusted Narrative Graph Preview y, antes de presentar cualquier claim, volver a validar el claim con el runtime exact-unit de respuestas y citas.

## Frontera con proveedores

La consulta trabaja sobre el provider view ya minimizado. Sus resultados contienen exclusivamente alias opacos de nodos y claims; nunca contienen IDs reales, localizadores, nombres de obra, capítulos, hashes ni metadatos de confianza.

El host puede resolver los claim aliases mediante resolveSelectedClaimAliases, pero los IDs resultantes deben volver a pasar por el runtime exact-unit de respuestas y citas. Una ruta del grafo no constituye por sí misma una explicación visible ni una cita.

## Fallo seguro

Se rechazan:
- alias que no representen entidades;
- grafos con IDs duplicados, aristas colgantes o dirección incorrecta;
- getters, proxies hostiles y propiedades inesperadas;
- profundidad, número de caminos o expansión fuera de presupuesto;
- proyecciones copiadas o no emitidas por el constructor;
- progreso no disponible, inválido o desactualizado.

La consulta no llama a proveedores, no activa producción y no promueve afirmaciones editoriales.
