# Run 499 — Hostile-input hardening for reading coordinates

## Change
The canonical coordinate resolver now snapshots input from own enumerable data properties only. It rejects accessors, symbols, unexpected keys, exotic prototypes, sparse/extended arrays, and malformed coordinate records. Reflection is guarded so proxy traps and revoked proxies fail closed.

The resolver returns only normalized metadata and never reads EPUB text. Coordinate comparison remains scoped to identical book, edition, and manifest revision.

## Tests
Synthetic tests cover getter non-execution, throwing proxy traps, extra fields, and symbol properties, alongside the existing resolution/comparison cases.

## Limits
These tests are committed but have not been executed in this run. They do not prove safety of a future native reader adapter, persistence layer, or provider integration. Production source availability remains unverified; the supplied bibliography is catalog metadata only.
