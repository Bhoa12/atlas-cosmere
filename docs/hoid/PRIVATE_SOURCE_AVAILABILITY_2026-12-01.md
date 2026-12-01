# Observación de disponibilidad de fuentes privadas — 2026-12-01

## Alcance de la observación

Esta nota registra únicamente una observación puntual del inventario de la Biblioteca y las comprobaciones realizadas durante Run 459. No sustituye el manifiesto de catálogo ni convierte la disponibilidad de un archivo en autorización narrativa.

## Cosmere

- `cosmere.epub` apareció en el inventario de la Biblioteca.
- Tamaño observado: 291.827.353 bytes.
- El archivo ZIP superó la comprobación CRC.
- El documento de navegación `EPUB/nav.xhtml` coincidió con el SHA-256 ya registrado para `cosmere-epub-merged-v1`.
- Se utilizó esa copia para inspeccionar exclusivamente El Imperio Final, capítulo 12.
- La huella del capítulo 11 ya registrada coincidió antes de inspeccionar el capítulo 12.

Esta observación no implica que los 17 títulos del grupo Cosmere hayan sido inspeccionados ni que todos sus pasajes estén disponibles para recuperación narrativa.

## Roshar

Se seleccionó una copia del EPUB omnibus de Roshar para una comprobación estructural. Su ZIP pasó CRC y su documento de navegación coincidió con el digest registrado para `roshar-omnibus-v1`. No se inspeccionó un nuevo capítulo de Roshar en esta ejecución.

## Separación de estados

- El catálogo sigue siendo metadata-only y contiene 24 obras (17 del grupo `cosmere.epub` y 7 del grupo `roshar-epubs`).
- `sourceCatalogManifest.accessStatus` permanece `not-asserted`: es un manifiesto estático de identidad bibliográfica, no un registro dinámico de disponibilidad.
- La planificación de ingestión conserva `sourceAvailability: "not-checked"`; una observación puntual de fuente se registra por separado.
- La inspección de un XHTML prueba la identidad de esos bytes, no la revisión editorial ni la autorización para servir afirmaciones.
- El resumen de capítulo 12 permanece en `pending-review`; el primer cursor elegible es capítulo 13.
- El registro de conocimiento de producción y las afirmaciones aprobadas permanecen vacíos.

No se copia ni se conserva en esta nota ningún texto de los EPUB, contenido XHTML, imagen, URI privada ni ruta local del archivo.

## Reconsulta del inventario durante Run 460

En una reconsulta posterior del inventario de la Biblioteca, filtrada por archivos EPUB y recorrida recursivamente, aparecieron seis entradas correspondientes a copias del material de Roshar; `cosmere.epub` no apareció en ese resultado.

No se repitieron la validación CRC, la inspección de navegación ni la lectura del capítulo 12 en esta ejecución. Por tanto:

- La observación de Run 459 sigue siendo un registro histórico puntual.
- No se afirma que `cosmere.epub` esté disponible ahora.
- El digest ya registrado del capítulo 12 permanece como dato de integridad previamente incorporado, no como prueba de disponibilidad actual.
- No se añade ninguna inspección, resumen ni evidencia narrativa nueva en Run 460.
