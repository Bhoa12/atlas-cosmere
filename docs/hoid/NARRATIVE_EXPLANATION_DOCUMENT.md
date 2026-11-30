# Hoid IA — documento estructurado de explicación

## Objetivo

Run 450 añade un formateador provider-neutral para convertir una respuesta exact-unit ya aceptada por el host de confianza en un documento de revisión estructurado. No genera prosa ni decide qué conocimiento está autorizado.

## Clasificación epistemológica

Cada segmento conserva literalmente el texto de una afirmación editorial aprobada y se clasifica según su `assertionKind`:

- `editorial-claim`: afirmaciones editoriales sobre identidad, apariencia, habilidad, limitación, relación, acontecimiento o ubicación. La etiqueta no significa verdad incontrovertible.
- `interpretation`: interpretación editorial explícita.
- `theory`: teoría; nunca se presenta como hecho confirmado.
- `unclassified`: afirmación sin clasificación disponible; no se infiere una categoría.

El documento agrupa índices de segmentos por clase epistemológica, pero conserva el orden canónico y el texto original de los segmentos. No reescribe ni resume las afirmaciones.

## Referencias de libro y capítulo

Cada cita visible contiene únicamente `bookId`, número de capítulo, ordinal de lectura y marca de etiqueta ambigua. El ordinal permite distinguir unidades cuando una edición repite el mismo número visible de capítulo.

Antes de construir el documento, se revalidan las referencias de origen, primera aparición segura y desbloqueo contra el manifiesto de edición. Solo se muestra la referencia de origen. No se exportan IDs de evidencia, IDs de unidad, fingerprints, localizadores EPUB, referencias de desbloqueo ni umbrales de spoiler.

Las citas se deduplican por identidad exacta de capítulo, no solo por número visible.

## Integridad

El formateador comprueba:
- forma exacta del objeto y ausencia de getters;
- coincidencia entre texto, segmentos y orden canónico de claims;
- cobertura exacta de todas las evidencias mediante citas;
- consistencia entre las citas globales y las citas de cada segmento;
- referencias de capítulo vigentes y pertenecientes a una edición verificada;
- clasificación epistemológica conocida.

Ante una discrepancia no devuelve un documento parcial.

## Límite de autoridad

`buildHoidNarrativeExplanationReviewDocument` es un formateador, no una frontera de autorización. Debe invocarse únicamente desde el sink después de que `HoidTrustedExactUnitAnswerHost` haya aceptado el answer y el permit. No debe usarse para validar respuestas de proveedor ni para saltarse el runtime exact-unit.

El resultado declara `mode: review-only` y `productionActivation: not-activated`. No escribe progreso, bundles ni catálogo y no se conecta a la pantalla de producción.

## Proveedores

El módulo no importa SDK, no realiza red y no define contratos de proveedor. El modelo no recibe este documento como autoridad; su única función en el puente anterior sigue siendo seleccionar un camino visible.

## Pruebas

Los fixtures usan afirmaciones y evidencias sintéticas. Se comprueban separación de clases epistemológicas, deduplicación de capítulos, ausencia de identificadores internos, cobertura de citas, rechazo de referencias obsoletas, texto alterado y objetos con getters.

No se leen, copian ni suben pasajes de EPUB ni XHTML protegido.
