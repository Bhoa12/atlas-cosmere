# Run 459 — El Imperio Final, capítulo 12

## Alcance

Se inspeccionó un único documento XHTML de la copia privada de `cosmere.epub` disponible en la Biblioteca. El objetivo fue ampliar la cobertura de documentos y staging editorial sin incorporar texto original, modificar el progreso ni habilitar conocimiento de producción.

## Verificación de la edición y del destino

- El archivo ZIP superó la validación CRC.
- El paquete EPUB declara `EPUB/package.opf` como documento de paquete.
- La navegación `EPUB/nav.xhtml` coincide con el digest registrado para `cosmere-epub-merged-v1`: `85c53b4a8a24bffdd1c2cbba99bcd5da47d47b78589d784047e0fcb9cfab7aee`.
- El digest registrado de capítulo 11 coincidió con los bytes de la fuente seleccionada.
- La navegación contiene exactamente una entrada para «Capítulo 12».
- El destino relativo es `books/b000001/OEBPS/Text/012.xhtml`.
- El OPF contiene exactamente un elemento de manifiesto para ese destino (`r64`) y el spine contiene exactamente una referencia (ordinal 25).
- El documento XHTML mide 42.489 bytes; SHA-256: `e836dc9b7d252f4c8236babf083f26cb9f5e44ac4a4efcef3e944571272a7f0a`.

## Resultado editorial

Se añadió el borrador original `tfe.chapter-012.vin-first-venture-ball-and-elend`.

- Resumen original en español: 133 palabras.
- SHA-256 del resumen: `28389baaa2c2464b0a2406f00d210ec42b0ae6daf50da916bd537c3941f4cbc0`.
- Obra y capítulo de evidencia: `tfe`, capítulo 12.
- Primera aparición segura: capítulo 12.
- Watermark de evidencia: capítulo 12.
- Primer cursor de lector elegible: capítulo 13.
- Estado: `pending-review`.

El resumen cubre únicamente los hechos del capítulo inspeccionado. No se ha aprobado ninguna afirmación ni se ha añadido conocimiento al registro de producción.

## Límites preservados

- No se copió ni se subió texto íntegro protegido.
- No se incorporaron bytes EPUB, XHTML, imágenes, rutas privadas ni texto extraído.
- No se modificó el progreso del lector.
- No se modificó ninguna autorización de spoilers.
- No se creó recibo de activación.
- No se realizó egress a un proveedor de IA.

La allowlist de documentos registra únicamente el digest del XHTML y el staging conserva un resumen original con procedencia exacta. La revisión editorial independiente sigue siendo obligatoria.
