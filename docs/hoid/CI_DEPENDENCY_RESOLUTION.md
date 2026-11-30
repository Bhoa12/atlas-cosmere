# Hoid IA — estabilidad de dependencias de CI

**Fecha de observación:** 2026-11-30

Los workflows de Run 434 y de validación de confianza devolvieron `E404` al descargar `https://registry.npmjs.org/rollup/-/rollup-4.69.1.tgz`. La versión 4.69.1 no aparece publicada en el catálogo de versiones consultado; la última versión estable publicada que aparece es 4.69.0.

Para evitar que la resolución semver sin lockfile vuelva a seleccionar el artefacto inexistente, se añade un override explícito de Rollup a `4.69.0`. Es una fijación de parche en la misma línea mayor y no añade un proveedor ni una dependencia directa.

Esta fijación es una mitigación de reproducibilidad de CI, no una afirmación de que el código Hoid requiera Rollup. Debe revisarse cuando el registro npm publique una versión posterior verificable o cuando se incorpore un lockfile mantenido. No se debe actualizar a una versión no publicada ni omitir la verificación de integridad de npm.

Referencias de disponibilidad observada:
- [Historial de versiones de Rollup en npm](https://www.npmjs.com/package/rollup?activeTab=versions)
- [Versiones publicadas de Rollup](https://security.snyk.io/package/npm/rollup/versions)

