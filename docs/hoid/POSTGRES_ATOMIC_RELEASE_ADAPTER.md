# PostgreSQL atomic answer release adapter

## Scope

Provider-neutral PostgreSQL repository adapter for Hoid's atomic answer-release
port. The pool contract is intentionally small: `connect()`, client
`query()`, and `release()`. No provider SDK is imported.

## Transaction guarantee

Every operation in a release callback uses one checked-out client:

1. `BEGIN`.
2. `SELECT ... FOR UPDATE` on the canonical reader/work/edition progress row.
3. The orchestration gate compares the receipt's exact revision and manifest.
4. Insert the answer under a reader-scoped idempotency key.
5. `COMMIT`, or `ROLLBACK` on error.
6. Release the client in all cases.

All progress writers must lock or update the same progress row and increment
its revision in the same transaction. Use a consistent lock order.

## PostgreSQL int8 boundary

The `pg` driver commonly exposes PostgreSQL `int8` values as decimal strings.
The adapter routes progress revisions, stored revisions and generated answer
IDs through `parseSafePgInteger`. Values outside JavaScript's safe integer
range are rejected rather than rounded. If the product ever needs larger
revisions, change the public contract to carry decimal strings or BigInt
end-to-end; do not widen this conversion silently.

## Idempotency

The unique key is `(reader_id, idempotency_key)`. An identical retry returns
the existing answer ID. Reuse for different answer content or authorization
metadata raises `IdempotencyConflictError`.

## Verification and limitations

The focused Node tests use a deterministic fake pool. They verify transaction
query ordering, row-lock SQL, rollback, client release, idempotency SQL and
safe int8 conversion. They are contract tests, not proof of behavior against
a live PostgreSQL server.

Before production, run migrations in an isolated PostgreSQL database and test
two concurrent connections racing progress updates against answer release.
Authenticated server wiring, signed authorization receipts, evidence support
and semantic spoiler validation remain upstream requirements.

No EPUB text, excerpts or plot summaries belong in this adapter.
