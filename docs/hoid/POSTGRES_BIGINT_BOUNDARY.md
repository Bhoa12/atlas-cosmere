# PostgreSQL BIGINT boundary

## Decision

Do not use `Number(row.revision)` or `Number(row.progress_revision)` on PostgreSQL `bigint` values without a range check. JavaScript numbers are exact only through `Number.MAX_SAFE_INTEGER`; silently rounded revisions can undermine compare-and-swap and authorization equality checks.

The shared codec in `src/hoid/progress/postgresIntegerCodec.cjs` accepts decimal strings, bigint values, and already-safe integer numbers. It rejects negative, malformed, fractional, non-finite, and out-of-safe-range values. The chosen policy is fail-closed rather than silently switching the domain contract to floating-point numbers.

## Integration requirement

The PostgreSQL atomic release adapter must use this codec for every `int8` field entering a JavaScript number contract, including progress revisions and returned answer identifiers. Alternatively, a future contract may retain decimal strings end-to-end; mixing representations is prohibited.

## Verification boundary

The unit tests cover conversion and overflow boundaries. They do not prove transaction isolation, row locking, idempotency under contention, or migration compatibility. Those require a disposable PostgreSQL instance and multi-connection integration tests. The adapter proposal currently uses a simulated pool, so it must not be described as PostgreSQL concurrency-verified.
