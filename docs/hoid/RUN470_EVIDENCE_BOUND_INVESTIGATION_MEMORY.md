# Run 470 — evidence-bound investigation memory

## Objetivo

Una investigación solo puede entrar en el historial semántico de la sesión cuando la respuesta completada aporta al menos una cita de presentación canónica. El historial deja de registrar únicamente que se ejecutó una ruta: registra que la ruta terminó con una proyección bibliográfica validable.

## Contrato de finalización

recordCompleted requiere answerCitations y falla de forma cerrada si el campo falta, está vacío o contiene una referencia no canónica.

Cada cita se valida contra:

- El catálogo bibliográfico controlado por el proyecto.
- El manifiesto de lectura de la edición registrada.
- La identidad exacta de capítulo, ordinal y localizador.
- El ámbito de obras seleccionado para la respuesta.

El llamante de producción entrega citas únicamente después de la revalidación del ámbito de progreso de la respuesta. Si no hay citas válidas, la investigación no se marca como completada y no alimenta la memoria de contexto.

## Datos conservados

La entrada metadata-only incorpora dos campos:

- citationFingerprint: SHA-256 de las claves canónicas de cita ordenadas de forma determinista.
- citationCount: número de citas distintas representadas por el digest.

No se conservan títulos, IDs de obra, ordinales, localizadores, IDs de evidencia, preguntas, respuestas ni texto de fuentes. El digest permite detectar que dos registros se basan en conjuntos de referencias distintos sin convertir el historial en un almacén de citas.

## Lectura del historial

El planificador y el presentador de contexto exigen ambos el nuevo contrato exacto. Una entrada antigua, incompleta o manipulada se rechaza como invalid-history; no se intenta inferir su procedencia ni migrarla silenciosamente. Cada objeto de historial también lleva una marca de identidad en memoria emitida por la sesión local; las copias serializadas, clones y objetos con forma de historial fabricados externamente se rechazan aunque reproduzcan los campos y hashes.

Las relaciones del grafo solo pueden aprovechar investigaciones cuya entrada contiene una huella de citas válida y cuyo progreso y ámbito coinciden exactamente con la petición actual.

## Límite epistemológico

citationFingerprint demuestra la identidad del conjunto de referencias proyectadas, no que cada cita implique semánticamente cada frase de la respuesta. La entailment sigue dependiendo del runtime de evidencias, de los claims revisados y de sus atestaciones. La memoria no eleva una interpretación o teoría a hecho.

## Privacidad y spoilers

- El historial sigue siendo efímero y limitado a la sesión.
- No se almacenan pasajes, texto EPUB/XHTML ni localizadores.
- No se cambian permisos narrativos, primeras apariciones seguras ni desbloqueos.
- No se incorporan afirmaciones narrativas nuevas ni datos de los EPUB privados.
- No se añaden proveedores, SDKs ni llamadas de red.
- Los fixtures de pruebas son sintéticos y no representan hechos del Cosmere.

## Validación

El workflow dedicado ejecuta conjuntamente las suites de sesión, planificador, presentador y conversación; TypeScript estricto incluyendo HoidScreen.tsx; y git diff --check.
