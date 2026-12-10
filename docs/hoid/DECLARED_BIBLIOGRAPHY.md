# Catálogo bibliográfico declarado de Hoid

Este catálogo registra únicamente los títulos que el usuario ha declarado disponibles. No demuestra que los archivos estén montados, que sus EPUB se hayan abierto ni que el contenido esté indexado.

## Fuentes

- `cosmere.epub`: 17 obras declaradas.
- EPUBs de Roshar: cinco novelas principales declaradas por cantidad, sin inventar sus títulos en este manifiesto, más *Danzante del Filo* y *Esquirla del amanecer*.

## Estados

Todas las entradas usan `status: "declared"`. No deben elevarse a `verified` o `indexed` hasta que un adaptador local inspeccione el archivo, valide su estructura y produzca un manifiesto de edición verificable.

El catálogo no contiene rutas locales, texto de capítulos, resúmenes ni datos de progreso. Las relaciones de lectura y permisos de spoilers se mantienen fuera de este módulo; la pertenencia al catálogo nunca concede autorización para recuperar evidencias.

## API

- `getDeclaredBibliography()`: devuelve una instantánea congelada del catálogo.
- `getWorkById(workId)`: resuelve un identificador exacto o devuelve `null`.

## Pruebas

```sh
node --test src/hoid/catalog/privateSourceCatalog.test.cjs
```
