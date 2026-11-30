# Hoid IA — disponibilidad observada de fuentes privadas (2026-11-30)

## Alcance y método

Snapshot de disponibilidad observado el **30 de noviembre de 2026** en la Biblioteca de archivos. Se filtró el inventario por EPUB y se materializaron las seis entradas devueltas: dos copias de cada uno de tres paquetes únicos.

La inspección se limitó a:

- contenedor ZIP y `META-INF/container.xml`;
- metadatos OPF, manifiesto y spine;
- navegación EPUB 3 o NCX y recuento de entradas;
- tamaño del paquete y comparación de duplicados.

No se abrió ningún XHTML de capítulo, no se extrajo prosa, no se generaron resúmenes y no se copió ni subió ningún EPUB al repositorio. Los duplicados se compararon por SHA-256 completo únicamente para confirmar que eran byte a byte idénticos; sus hashes de paquete no se publican en este informe.

## Paquetes Roshar disponibles

| Paquete único | Obras del catálogo | Tamaño observado | Manifiesto OPF | Spine | TOC | Capítulos numerados |
|---|---|---:|---:|---:|---:|---:|
| `El_Archivo_de_las_Tormentas_15_Brandon_Sanderson.epub` | Cinco novelas principales de Roshar | 97,318,466 bytes | 1,687 | 849 | 702 | 552 |
| `4 Danzante del Filo Brandon Sanderson.epub` | Danzante del Filo | 2,176,643 bytes | 46 | 30 | 25 | 20 |
| `6 Esquirla del amanecer Brandon Sanderson.epub` | Esquirla del amanecer | 2,062,124 bytes | 47 | 31 | 24 | 19 |

El EPUB omnibus declara idioma `es-ES`, título `El Archivo de las Tormentas 1-5`, autor Brandon Sanderson y editor Epublibre. Sus cinco segmentos de navegación contienen estos recuentos numerados:

| Obra | Capítulos numerados |
|---|---:|
| El Camino de los Reyes | 75 |
| Palabras radiantes | 89 |
| Juramentada | 122 |
| El Ritmo de la Guerra | 117 |
| Viento y Verdad | 149 |
| **Total** | **552** |

Danzante del Filo y Esquirla del amanecer tienen metadatos en español, autor Brandon Sanderson y editor Epublibre. Sus 20 y 19 entradas numeradas coinciden con los manifiestos estructurales existentes.

Para los tres paquetes, las huellas OPF y navegación observadas coinciden con los valores ya fijados en `epubWorkSegmentation.ts`. Esto confirma la identidad de estructura y navegación registrada; no equivale a inspeccionar los cuerpos de capítulo.

## Duplicados

La Biblioteca contiene dos entradas de cada uno de los tres paquetes anteriores; las copias con sufijo `(1)` son byte a byte idénticas a sus respectivas copias sin sufijo. Se deben tratar como duplicados de almacenamiento, no como nuevas ediciones ni como obras adicionales.

## Estado de `cosmere.epub`

No apareció ningún archivo llamado `cosmere.epub` en el inventario de la Biblioteca filtrado por EPUB durante esta observación.

Por tanto:

- Las 17 obras atribuidas a `cosmere.epub` permanecen correctamente en la bibliografía metadata-only, según el índice proporcionado por el usuario.
- En esta ejecución no se verificaron los bytes, OPF, spine, TOC ni segmentación de `cosmere.epub`.
- La ausencia del archivo en esta Biblioteca no demuestra que el usuario nunca lo aportara; solo describe lo accesible en el snapshot actual.
- No se debe afirmar que se consultó ningún pasaje de esas 17 obras.

## Efecto sobre la arquitectura

Este informe no cambia `HOID_SOURCE_CATALOG_MANIFEST.accessStatus = "not-asserted"`. El manifiesto de catálogo sigue describiendo identidades de obras, no disponibilidad de bytes. La disponibilidad es temporal y debe registrarse por separado.

Tampoco cambia:

- las autorizaciones de progreso ni los límites de spoilers;
- los 114 documentos de capítulo inspeccionados que ya constan en la auditoría de cobertura;
- los 69 resúmenes pendientes de revisión;
- el registro de conocimiento de producción, que permanece vacío;
- las afirmaciones aprobadas, que permanecen vacías.

La presencia de un EPUB permite auditar su estructura, pero no autoriza por sí sola una afirmación narrativa, una recomendación interobra ni el desbloqueo de un capítulo.


## Actualización posterior — Run 442

El snapshot de disponibilidad anterior describía una inspección estructural sin abrir cuerpos XHTML. En una ejecución posterior se volvió a materializar el mismo omnibus de Roshar y se inspeccionó individualmente El Camino de los Reyes, capítulo 25, después de comprobar el digest del capítulo 24, la entrada TOC, el manifiesto OPF y el spine. El nuevo digest XHTML quedó registrado en la allowlist y un resumen original quedó en staging, pendiente de revisión.

La cobertura posterior asciende a 119 documentos de capítulo inspeccionados y 74 resúmenes pendientes de revisión. Esta actualización no cambia la observación original sobre la ausencia de `cosmere.epub`: el inventario EPUB actual sigue devolviendo únicamente los tres paquetes únicos de Roshar (con duplicados byte a byte idénticos). Las 17 obras de Cosmere continúan catalogadas, pero no se ha consultado ningún pasaje de ellas en esta ejecución.
