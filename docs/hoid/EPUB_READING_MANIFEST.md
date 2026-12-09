# Hoid: manifiesto estructural EPUB

Este módulo convierte **metadatos y navegación ya extraídos por un adaptador EPUB** en un manifiesto determinista. No abre ZIP/EPUB por sí mismo y no demuestra que un archivo concreto esté disponible.

## Límites deliberados

- El adaptador de almacenamiento/ZIP es una dependencia externa; el núcleo no depende de un proveedor de IA ni de una biblioteca ZIP.
- Solo se conservan identificadores de edición, metadatos de paquete y etiquetas/localizadores de navegación.
- No se copia XHTML, texto de capítulos, imágenes ni recursos del EPUB.
- Los href deben ser relativos, no contener traversal y no repetirse.
- El digest SHA-256 identifica la representación estructural canónica; no acredita autenticidad ni integridad del EPUB original.
- La navegación puede incluir secciones que no sean capítulos. No se debe interpretar el ordinal como número de capítulo sin una clasificación verificada.
- Los objetos deben ser datos simples; se rechazan getters para evitar efectos durante la validación. Como cualquier reflexión sobre Proxy puede ejecutar traps, el adaptador debe producir objetos JSON ordinarios desde un proceso confiable.

## Contrato

`buildReadingManifest({ sourceId, editionId, packageMetadata, navigation })`

Cada entrada de navegación contiene `label`, `href` y opcionalmente `kind` (`chapter`, `part`, `interlude`, `section`). El resultado incluye `schemaVersion`, metadatos, navegación ordenada y digest.

## Pruebas

Ejecutar con Node.js:

```sh
node --test src/hoid/epub/readingManifest.test.cjs
```

Estas pruebas son sintéticas. Hasta ejecutar el lector sobre los archivos privados, todas las obras permanecen en estado declarado, no verificado.
