# PostgreSQL answer publication adapter

## Scope

This adapter implements the transaction port consumed by `publishAnswerAtomically`. It uses an injected node-postgres-compatible pool; no database package is imported by Hoid core. The authenticated server composition root must supply `subjectId`. Never accept that identifier from mobile request payloads.

## Transaction guarantees

- Opens one client and starts `SERIALIZABLE`.
- Reads the authoritative progress row with `SELECT ... FOR UPDATE`.
- Performs the final authorization read and answer insert on the same client.
- Uses a database UNIQUE constraint on `(subject_id, idempotency_key)`.
- Treats a duplicate idempotency key as a failed publication, not a second success.
- Commits only after the supplied transaction callback resolves; otherwise rolls back.
- Always releases the client.

The progress writer must update the same `hoid_reader_progress` row and increment `revision` in its own transaction. The row lock plus serializable isolation prevents a concurrent progress change from slipping between the final read and insert. The caller must retry serialization failures from a fresh trusted snapshot; it must not reuse a stale authorization snapshot.

## Schema

Apply `migrations/hoid/001_answer_publication.sql`. The migration stores progress metadata and generated answer JSON only. It must not store EPUB bytes, extracted copyrighted passages, or raw chapter text.

## Security boundary

- `subjectId` comes from authenticated server context.
- Database credentials remain server-side.
- Apply least-privilege database grants and tenant isolation appropriate to the deployment.
- Keep provider calls outside the database transaction; only final authorization and persistence occur inside it.
- A successful database transaction does not replace the semantic evidence-support verifier or the pre-generation spoiler filter.

## Limitations

The included tests use a deterministic fake client and verify SQL ordering, rollback, duplicate-key handling and release. They are not a live PostgreSQL integration test. Before production, run this adapter against the target PostgreSQL version with two-session concurrency tests, serialization-failure retries, migration checks and real permission/RLS tests.
