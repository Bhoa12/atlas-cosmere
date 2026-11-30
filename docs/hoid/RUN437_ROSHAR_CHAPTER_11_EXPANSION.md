# Hoid IA — Run 437: tres documentos de capítulo 11 de Roshar

## Fuente y verificación

Se reabrió el EPUB omnibus privado de Roshar desde la Biblioteca. El contenedor ZIP superó la validación CRC y la huella de navegación coincidió con la edición registrada:

- Edición: `roshar-omnibus-v1`.
- Navigation SHA-256: `08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025`.
- Paquete seleccionado: omnibus de las cinco novelas principales de Roshar.
- Inspección: únicamente los tres XHTML objetivo, después de resolver cada href desde el TOC, comprobar su entrada OPF y confirmar su pertenencia al spine.

Antes de inspeccionar cada capítulo 11, el digest del capítulo 10 correspondiente se comparó con la allowlist existente y coincidió. Los tres documentos nuevos se fingerprintaron desde sus bytes XHTML descomprimidos; los cuerpos se descartaron después de preparar resúmenes originales.

| Obra | Capítulo | Href relativo | Ordinal del spine | Digest anterior | Digest nuevo |
|---|---:|---|---:|---|---|
| Palabras radiantes | 11 | `L2-023.xhtml` | 154 | `9ded7cabd6c50f30182c3f236cc8e206f3d9af6ed1e0bed28ecdfb48d1fa002d` | `e11a64cad876b993e164e7c01e08a6c1d3e367d7de2ef665ee34114995b6d921` |
| Juramentada | 11 | `L3-024.xhtml` | 299 | `6b26b6bd6284aedb121000a803bc4873e3d610d60d2117290354eb1bf7cee307` | `e29619abc61105d7db4b40a847f534b59d9cbff3d02e0299e95c76cd4ceffbea` |
| El Ritmo de la Guerra | 11 | `L4-025.xhtml` | 481 | `5c131c44ae47518fa09aa445a989667332ecaf639ad6fde95b47206d00118c63` | `567f4f1151fab40c53a4668aecbe066812d42b9733cb618d683fe04bcc7644a4` |

## Resúmenes originales preparados

| Obra | ID de borrador | SHA-256 del resumen | Estado |
|---|---|---|---|
| Palabras radiantes | `wor.chapter-011.shallan-shadesmar-and-tvlakv` | `e3acbd4f25e4773592c2473ae24b5eade364a276a3ec3567c50aba9ca4c3e1aa` | pending-review |
| Juramentada | `ob.chapter-011.dalinar-rathalas-and-oathbringer` | `f260eb1611e5b5266cfdf40430218b80472afe7ea6e5761ab9e16996d02045c4` | pending-review |
| El Ritmo de la Guerra | `row.chapter-011.venli-listeners-and-leshwi-warning` | `6b8a926c83ec9127f5eca676068dd9d8bc9e5bb06d072b20df10e09042df1b1b` | pending-review |

Los tres borradores son paráfrasis editoriales originales, no transcripciones. Cada uno está ligado a la edición exacta, a su localizador de capítulo 11 y al SHA-256 del documento inspeccionado. El watermark de evidencia es capítulo 11; el primer cursor elegible es capítulo 12. Los borradores no entran en recuperación de producción hasta completar el proceso editorial independiente.

## Efecto y límites

- Documentos de capítulo inspeccionados: 114 → 117.
- Resúmenes originales en staging: 69 → 72.
- Resúmenes pendientes de revisión: 69 → 72.
- Obras con documentos inspeccionados: 8 (sin cambio).
- Obras con resúmenes en staging: 4 → 7.
- Conocimiento de producción: 0 (sin cambio).
- Afirmaciones aprobadas: 0 (sin cambio).
- Progreso del usuario y autorizaciones de spoilers: sin cambios.

No se añadió texto de los EPUB, cuerpos XHTML, pasajes, imágenes, títulos de capítulo, rutas privadas de dispositivo ni identificadores de archivo. Los únicos datos fuente conservados son metadatos de edición/localización y huellas criptográficas de los documentos.
