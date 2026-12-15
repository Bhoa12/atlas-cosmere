# PostgreSQL atomic answer release adapter

## Scope

This adapter implements the repository port consumed by
`progress/atomicAnswerRelease.cjs`. It is provider-neutral and accepts a
PostgreSQL-compatible pool exposing `connect()`; it does not depend on a
specific driver package.

## Transaction guarantee

Every operation in a release callback uses one checked-out client:

1. `BEGIN`
2. `SELECT ... FOR UPDATE` on the canonical reader/work/edition progress row
3. Compare the receipt's exact revision and manifest digest in the orchestration gate
4. Insert the answer with a reader-scoped idempotency key
5. `COMMIT`; on any thrown error, `ROLLBACK`
6. Release the client in all cases

PostgreSQL row locks serialize progress updates against release for the same
progress row. All write paths must lock/update that same row and increment its
revision transactionally. Keep a consistent lock order.

## Idempotency

The unique key is `(reader_id, idempotency_key)`. A retry with identical answer,
scope, revision, evidence digest, and decision ID returns the existing answer
ID. Reuse of the key for different content or authorization metadata raises
`IdempotencyConflictError`.

## Migration

`db/migrations/hoid/001_atomic_answer_release.sql` creates the progress and
answer tables. Review naming, retention, privacy, and migration-runner
conventions before production use.

## Verification and limitations

The focused Node tests use a deterministic fake pool to verify query ordering,
row-lock SQL, rollback, release, and idempotency SQL. They are adapter contract
tests, not a substitute for integration tests against a real PostgreSQL server.
Before production:
- run migrations in an isolated PostgreSQL test database;
- exercise two concurrent connections (progress update racing answer release);
- verify transaction rollback and unique-key races;
- add authenticated server wiring and server-issued authorization receipts;
- add claim-support and semantic spoiler checks before receipt issuance.

No EPUB content or plot summaries belong in this adapter.
