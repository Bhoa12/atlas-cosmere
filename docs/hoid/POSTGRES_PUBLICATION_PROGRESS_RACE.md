# PostgreSQL publication/progress race test

## Purpose

This integration test verifies the serialization boundary between answer publication and a concurrent progress writer for one authenticated reader/work/edition tuple.

## Interleaving under test

1. The publication adapter starts a SERIALIZABLE transaction.
2. It reads the exact progress row with SELECT ... FOR UPDATE and captures revision r1.
3. A second PostgreSQL session begins an UPDATE of that same composite-key row, attempting to advance it to r2.
4. The test verifies that the progress writer is blocked while publication owns the row lock.
5. Publication inserts an answer bound to r1 and commits.
6. The progress writer proceeds and commits r2.
7. The test asserts that the stored answer is bound to r1 and the authoritative progress is now r2.

This is a valid serial order: publication linearizes before the progress advance. The inverse order is already covered by the adapter's stale-revision rejection path and should be retained as a separate regression.

## Scope and limitations

- Uses two real PostgreSQL sessions and the PostgreSQL 16 service container.
- Uses synthetic identifiers and evidence metadata only.
- Does not ingest EPUB bytes, excerpts, summaries, or embeddings.
- Exercises the row-locking contract of the adapter from PR #776; it does not prove deployment grants, RLS policy correctness, or application authentication.
- CI is the required validation. Do not treat the test as passed until its workflow run reports success.
