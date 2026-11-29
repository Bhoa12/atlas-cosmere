# Contrato de proveedor de Hoid IA

## Propósito

El núcleo de Hoid no depende de un SDK, modelo o servicio concreto. Cualquier integración de generación debe implementarse detrás de un adaptador que respete este contrato conceptual.

## Dos contratos de salida distintos

Hoid mantiene separados el selector de afirmaciones y los proveedores de generación. No deben compartir un payload genérico ni inferir permisos a partir de datos recibidos.

### Selector de afirmaciones (selectionProtocol)

El adaptador del selector recibe exclusivamente una instantánea inmutable y cerrada, creada por la fábrica canónica del protocolo:

- versión y fingerprint de la solicitud;
- pregunta validada e intención;
- candidatos editoriales previamente aprobados (ID, texto original aprobado e IDs de evidencia);
- presupuesto cerrado de afirmaciones, evidencias, obras y caracteres.

No recibe progreso, capítulos, cursores, ámbito de libro, localizadores EPUB, texto fuente, resúmenes sin aprobar, identificadores de sesión ni estado de la interfaz. El progreso y el ámbito local quedan incorporados al fingerprint antes de cruzar esta frontera, pero sus valores no se envían. La respuesta del selector solo puede devolver IDs de afirmaciones ligados al fingerprint de esa solicitud.

El adaptador exige la capability en memoria emitida por la fábrica canónica; un objeto congelado de aspecto equivalente, clonado o serializado se rechaza. Esta marca acredita el origen del snapshot, no sustituye la validación editorial de los candidatos que realiza el runtime.

Antes del egress, tanto la pregunta como el texto de cada candidato deben estar ya en Unicode NFC y no contener caracteres de control ni de formato invisible (categoría Unicode Cf, incluidos controles bidi). El adaptador rechaza entradas no canónicas en vez de reescribir texto editorial silenciosamente; así el fingerprint sigue identificando exactamente el contenido revisado.

### Proveedores de generación (providerRequestSnapshot)

Cuando un flujo de generación necesita contexto, recibe una instantánea separada con la pregunta, el progreso canónico mínimo y, solo si se habilita desde el pipeline interno, hechos originales con procedencia verified y desbloqueados. Nunca recibe el estado mutable de la aplicación, texto íntegro EPUB/XHTML, bloques de capítulo, localizadores privados ni handles de archivos. Los flujos que no necesitan contexto no deben recibirlo.

Ambas entradas son snapshots detached. Ningún adaptador puede conservar referencias al estado mutable de lectura ni convertir el progreso recibido en autoridad para ampliar el catálogo editorial.

## Salida

La salida del proveedor es no confiable. Antes de mostrarse debe:

1. cumplir el contrato de respuesta esperado;
2. superar la validación runtime y la normalización canónica de controles invisibles y Unicode antes de cualquier análisis de spoilers;
3. pasar el filtro anti-spoilers;
4. respetar el catálogo y los límites de obra y capítulo;
5. degradarse o rechazarse ante cualquier ambigüedad.

Una respuesta del proveedor nunca constituye autorización para revelar conocimiento. La selección se revalida localmente contra el mismo presupuesto y contra la procedencia por capítulo antes de presentarse.

## Errores y límites temporales

Los adaptadores deben informar de errores y respetar un límite temporal configurado por la capa de aplicación. Un timeout, una respuesta incompleta o un formato desconocido no debe producir una respuesta parcial que pueda contener información no revisada.

## Recomendaciones

Las recomendaciones generadas por un proveedor se consideran contenido narrativo a efectos de seguridad. Deben atravesar las mismas validaciones que una explicación y no pueden insinuar revelaciones posteriores.

## Privacidad y fuentes

El adaptador solo recibe el contexto mínimo autorizado para la solicitud. No debe recibir texto íntegro protegido procedente de las fuentes privadas del usuario. Las entradas del catálogo se basan en metadatos, estructura de lectura y resúmenes originales respaldados.

Si el núcleo no dispone de un hecho verificable, debe expresarlo como una limitación antes de solicitar o presentar una afirmación inventada.

## Criterio de sustitución

Debe ser posible sustituir un proveedor remoto por uno local, simulado o desactivado sin modificar las reglas de progreso, autorización narrativa o filtrado anti-spoilers del núcleo de Hoid.
