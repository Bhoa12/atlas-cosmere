# PostgreSQL progress CAS regression

## Correctness assertion

The PostgreSQL adapter uses one statement with two mutually exclusive paths:

- Existing reader: update only when the stored revision equals the supplied expected revision and the expected revision is greater than zero.
- First write: insert only when the expected revision is zero; a conflicting reader key returns no row.

The test must assert the actual unqualified PostgreSQL target-table predicate:

`AND revision = $4`

It must not require `hoid_reader_progress.revision`, because the current UPDATE statement does not introduce that table alias. This was a test/SQL-shape mismatch, not evidence that the database predicate itself was absent.

The regression test also checks both path guards, the conflict clause, parameter ordering, and that all three uses of parameter $4 remain present.

## What this test proves

It verifies the SQL shape and adapter contract against a fake query function. It does **not** execute PostgreSQL, prove query planner behavior, or establish multi-connection isolation. A real PostgreSQL integration test with two concurrent transactions remains required before production use.

## Security boundary

The adapter persists the envelope as supplied. Authentication, canonical signature verification, reader authorization, and validation of the envelope payload remain service-layer responsibilities. No private EPUB bytes, excerpts, chapter maps, or narrative fixtures belong in this adapter.
