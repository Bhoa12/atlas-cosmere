# PostgreSQL answer publication adapter

## Scope

This adapter implements the transaction port consumed by `publishAnswerAtomically`. It uses an injected node-postgres-compatible pool; no database package is imported by Hoid core. The authenticated server composition root must supply `subjectId`, canonical `workId`, and concrete `editionId`. Never accept these identifiers from mobile request payloads.

## Multi-work progress model

A reader can have independent progress in many Cosmere works and editions. Therefore, progress is keyed by the composite tuple `(subject_id, work_id, edition_id)`, not by reader alone. The adapter is configured with one trusted tuple and locks only that exact row. A publication for another work, edition, or revision is rejected before insertion.

## Transaction guarantees

- Opens one client and starts `SERIALIZABLE`.
- Reads the exact reader/work/edition progress row with `SELECT ... FOR UPDATE`.
- Requires the authorization snapshot to be read before an answer can be inserted.
- Binds insertion to the same locked work, edition, and progress revision.
- Uses a database UNIQUE constraint on `(subject_id, idempotency_key)`.
- Treats a duplicate idempotency key as a failed publication, not a second success.
- Commits only after the supplied transaction callback resolves; otherwise rolls back.
- Always releases the client.

The progress writer must update the same composite-key row and increment `revision` in its own transaction. The row lock plus serializable isolation prevents a concurrent progress change from slipping between the final read and insert. The caller must retry serialization failures from a fresh trusted snapshot; it must not reuse a stale authorization snapshot.

## Schema

Apply `migrations/hoid/001_answer_publication.sql`. The migration stores progress metadata and generated answer JSON only. It must not store EPUB bytes, extracted copyrighted passages, or raw chapter text. The foreign key prevents answer records from referring to a reader/work/edition tuple without an established progress row.

## Security boundary

- All scope identifiers come from authenticated server context and server-side catalog resolution.
- Database credentials remain server-side.
- Apply least-privilege database grants and tenant isolation appropriate to the deployment.
- Keep provider calls outside the database transaction; only final authorization and persistence occur inside it.
- A successful database transaction does not replace the semantic evidence-support verifier or the pre-generation spoiler filter.

## Limitations

The included tests use a deterministic fake client and verify SQL ordering, exact scope binding, rollback, duplicate-key handling, stale revision rejection and release. They are not a live PostgreSQL integration test. Before production, run this adapter against the target PostgreSQL version with two-session concurrency tests, serialization-failure retries, migration checks and real permission/RLS tests.
