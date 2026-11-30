# Run 445 — corregir regresiones de integración heredadas

## Hallazgos en Run 444

La validación del HEAD `6cb8e7c39790d19a10b1677c6be1638cacd70b34` terminó con 31 workflows satisfactorios y 4 fallidos. Los cuatro fallos ejecutaban la misma suite `cosmereNavigationAudit.test.ts` dentro de cuatro workflows distintos.

La aserción de `getVerifiedChapterDocumentCount("twok")` todavía esperaba 25, mientras que la allowlist y la auditoría de fuentes ya registraban 26 documentos inspeccionados para `twok` tras incorporar el capítulo 26. No fue un fallo de integridad del capítulo ni un cambio de huellas: era una expectativa agregada sin actualizar.

## Hallazgo en la primera validación de Run 445

El nuevo workflow de regresión ejercitó por primera vez, en conjunto, las suites de recomendaciones adaptativas. Encontró dos fixtures sintéticos que aún usaban el registro de revisores schema v1 y omitían `independenceDomain`:

- `adaptiveReadingRecommendations.test.ts`
- `readerRecommendationPreferences.test.ts`

La política de Run 434 exige schema v2, dominios de independencia autenticados por la raíz y quórum de dominios distintos. El rechazo `blocked` era el comportamiento correcto de producción; el defecto estaba en fixtures que no se migraron en Run 435.

## Correcciones en Run 445

- Actualiza la expectativa de `twok` de 25 a 26 en `cosmereNavigationAudit.test.ts`.
- Migra ambos fixtures de recomendaciones a schema v2.
- Asigna dominios sintéticos distintos a los dos revisores de prueba.
- Amplía el workflow dedicado para ejecutar `editorialReviewSignatures.test.ts` y comprobar el contrato de confianza v2.
- Conserva las expectativas de los otros siete trabajos inspeccionados.
- No relaja la política de quórum ni introduce fallback para schema v1.
- No cambia ningún localizador, SHA-256, resumen, requisito de desbloqueo ni estado editorial.
- No promociona el resumen del capítulo 26: continúa pendiente de revisión y no pertenece al conocimiento de producción.

Los dominios de los fixtures son datos sintéticos. No acreditan independencia organizativa real ni provisionan claves o dominios de producción.

## Invariantes

- Los 1.110 localizadores de navegación no se confunden con documentos inspeccionados.
- El inventario de documentos inspeccionados permanece en 120.
- Los 75 resúmenes continúan pendientes de revisión.
- No se cambia el progreso del lector ni ninguna autorización de spoilers.
- No se añade texto EPUB/XHTML ni pasajes protegidos.

## Validación

El HEAD de Run 445 debe completar su propia matriz de CI. Los fallos de Run 444 son evidencia histórica y no se reescriben; Run 445 corrige las causas y ejecuta sus propias comprobaciones.

## Aislamiento

- Base: `feat/hoid-ia-core-run444`.
- Rama: `feat/hoid-ia-core-run445`.
- Sin merge ni auto-merge.
- `main` y las ramas anteriores permanecen sin escrituras.
