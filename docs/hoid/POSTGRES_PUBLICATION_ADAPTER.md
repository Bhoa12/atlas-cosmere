# PostgreSQL answer publication adapter

## Scope

This adapter implements the transaction port consumed by the provider-neutral answer publication service. It uses an injected node-postgres-compatible pool; no database package is imported by Hoid core. The authenticated server composition root must supply `subjectId`, canonical `workId`, and concrete `editionId`. Never accept these identifiers from mobile request payloads.

## Multi-work progress model

A reader can have independent progress in many Cosmere works and editions. Progress is keyed by `(subject_id, work_id, edition_id)`. The adapter locks only that exact row. A publication for another work, edition, or revision is rejected before insertion.

## Transaction guarantees

- Opens one client and starts `SERIALIZABLE`.
- Reads the exact reader/work/edition progress row with `SELECT ... FOR UPDATE`.
- Rejects revoked authorization and malformed progress metadata at the database boundary.
- Requires the authorization snapshot to be read before an answer can be inserted.
- Binds insertion to the same locked work, edition, and progress revision.
- Uses a database UNIQUE constraint on `(subject_id, idempotency_key)`.
- An exact retry with the same idempotency key, scope, progress revision and JSONB payload returns the original answer ID.
- Reusing an idempotency key for a different publication is rejected and rolled back.
- Commits only after the supplied transaction callback resolves; otherwise rolls back.
- Always releases the client.

The progress writer must update the same composite-key row and increment `revision` in its own transaction. The row lock plus serializable isolation prevents a concurrent progress change from slipping between the final read and insert. Serialization failures must be retried only from a fresh trusted snapshot; a stale authorization snapshot must never be reused.

## Validation

The unit suite uses a deterministic fake client for SQL ordering, scope binding, rollback, exact-retry idempotency, conflicting-key rejection, stale revision rejection and release. The integration suite runs against a real PostgreSQL 16 service in GitHub Actions, applies the migration, verifies publication and exact retry reuse of the same persisted answer ID, then holds and advances a progress row in a competing transaction and confirms that stale publication fails closed.

This integration test does not yet establish production grants or Row-Level Security (RLS). Those remain deployment-specific release gates.

## Schema and privacy

Apply `migrations/hoid/001_answer_publication.sql`. The migration stores progress metadata and generated answer JSON only. It must not store EPUB bytes, extracted copyrighted passages, or raw chapter text. The foreign key prevents answer records from referring to a reader/work/edition tuple without an established progress row.

## Security boundary

- All scope identifiers come from authenticated server context and server-side catalog resolution.
- Database credentials remain server-side.
- Apply least-privilege database grants and tenant isolation appropriate to deployment.
- Keep provider calls outside the database transaction; only final authorization and persistence occur inside it.
- A successful database transaction does not replace semantic evidence-support verification or the pre-generation spoiler filter.
