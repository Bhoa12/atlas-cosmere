# Hostile-input boundary for the source catalog validator

The catalog validator may receive objects from adapters or deserialization boundaries. JavaScript proxies and accessors can throw during prototype inspection, key enumeration, property reads, or iteration.

The validator therefore contains inspection failures and returns the stable fail-closed result `catalog:inspection_failed`. It must never treat an inspection exception as a valid catalog or leak the exception to callers.

This is defensive structural validation only. It does not authenticate catalog provenance, establish source availability, authorize retrieval, or prove narrative claims. Keep catalog values as plain data at trust boundaries where possible.

Focused tests: `node --test tests/hoid/validateSourceCatalogHostileInput.test.mjs`.
