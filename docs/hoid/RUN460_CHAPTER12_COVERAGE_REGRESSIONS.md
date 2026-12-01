# Run 460 — regresiones de cobertura tras registrar El Imperio Final, capítulo 12

## Objetivo

Reparar pruebas heredadas que seguían tratando el capítulo 12 de `tfe` como si su cuerpo no estuviera inspeccionado, después de que Run 459 incorporase su digest a la allowlist. El cambio conserva el significado de las pruebas negativas y no altera código de producción.

## Hallazgos de CI en el HEAD de Run 459

Los workflows señalaron tres expectativas obsoletas:

1. `coreferenceResolver.test.ts` utilizaba el capítulo 12 como evidencia sintética de un cuerpo no inspeccionado. Desde Run 459, ese capítulo tiene un digest registrado.
2. `epubEditorialSourceAccess.test.ts` esperaba que la allowlist devolviera `null` para el capítulo 12, lo cual dejó de ser cierto.
3. `chapterKnowledgeReadiness.test.ts` esperaba `not-audited` para el capítulo 12 pese a incluirlo en la partición de capítulos con digest registrado del audit completado.

Los fallos de readiness se repetían en varios workflows de cobertura y revisión; no representaban defectos independientes en cada workflow.

## Cambios de Run 460

- Las pruebas negativas de coreferencia pasan a usar el capítulo 13, que conserva locator de navegación pero no tiene digest corporal registrado.
- La prueba de acceso EPUB usa el capítulo 13 para comprobar que un locator no equivale a inspección del cuerpo.
- La prueba de readiness reconoce que el capítulo 12 está registrado y, dentro del audit sintético, no disponible; comprueba por separado que el capítulo 13 no tiene digest y permanece sin auditar.
- Se añade esta nota para mantener trazabilidad de las correcciones y su alcance.
- Se registra una reconsulta del inventario de la Biblioteca: no devolvió `cosmere.epub`, por lo que Run 460 no repitió ninguna inspección de fuente.

## Límites preservados

- No se modifica la lógica de autorización narrativa ni el filtro anti-spoiler.
- No se aprueba el borrador de capítulo 12: permanece `pending-review`.
- El primer cursor elegible para ese resumen sigue siendo el capítulo 13.
- No se escriben afirmaciones aprobadas ni entradas en el registro de conocimiento de producción.
- No se modifica el progreso del lector ni se crea un recibo de activación.
- No se leen, extraen, copian ni suben EPUB, XHTML, imágenes o pasajes protegidos en Run 460.
- No se realiza egress a proveedores de IA.

## Validación pendiente

Los cambios corrigen las tres causas de las aserciones observadas en los logs de Run 459. Los resultados definitivos de Vitest, TypeScript y los workflows de integración deben confirmarse sobre el HEAD final de Run 460 antes de considerar la rama validada.

## Aislamiento

- Base: `feat/hoid-ia-core-run459`.
- Rama: `feat/hoid-ia-core-run460`.
- La rama se crea desde el HEAD de Run 459.
- No se modifica Run 459, sus pull requests, `main` ni otras ramas.
- Sin auto-merge y sin fusión.
