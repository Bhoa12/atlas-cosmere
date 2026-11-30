# Run 445 — corregir la expectativa obsoleta de capítulos verificados

## Hallazgo en Run 444

La validación del HEAD `6cb8e7c39790d19a10b1677c6be1638cacd70b34` terminó con 31 workflows satisfactorios y 4 fallidos. Los cuatro fallos ejecutaban la misma suite `cosmereNavigationAudit.test.ts` dentro de cuatro workflows distintos.

La aserción de `getVerifiedChapterDocumentCount("twok")` todavía esperaba 25, mientras que la allowlist y la auditoría de fuentes ya registraban 26 documentos inspeccionados para `twok` tras incorporar el capítulo 26.

No fue un fallo de integridad del capítulo ni un cambio de huellas. Fue una expectativa agregada sin actualizar.

## Corrección

- Actualiza la expectativa de `twok` de 25 a 26 en `cosmereNavigationAudit.test.ts`.
- Conserva las expectativas de los otros siete trabajos inspeccionados.
- No cambia ningún localizador, SHA-256, resumen, requisito de desbloqueo ni estado editorial.
- No promociona el resumen del capítulo 26: continúa pendiente de revisión y no pertenece al conocimiento de producción.

## Invariantes

- Los 1.110 localizadores de navegación no se confunden con documentos inspeccionados.
- El inventario de documentos inspeccionados permanece en 120.
- Los 75 resúmenes continúan pendientes de revisión.
- No se cambia el progreso del lector ni ninguna autorización de spoilers.
- No se añade texto EPUB/XHTML ni pasajes protegidos.

## Validación

El cambio debe validarse en el HEAD de Run 445. Los cuatro workflows fallidos de Run 444 son evidencia histórica y no se reescriben; la nueva rama corrige la causa y debe ejecutar sus propias comprobaciones.

## Aislamiento

- Base: `feat/hoid-ia-core-run444`.
- Rama: `feat/hoid-ia-core-run445`.
- Sin merge ni auto-merge.
- `main` y las ramas anteriores permanecen sin escrituras.
