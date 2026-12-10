# SQL transactional release adapter

src/hoid/integration/sqlReleaseStore.cjs implements the
publishAnswerIfCurrent port without importing a database driver.

## Transaction manager contract

Inject withTransaction(callback). It must:

1. Acquire one database connection for the entire callback.
2. Begin a transaction before invoking the callback.
3. Commit only when the callback resolves.
4. Roll back if the callback throws or rejects.
5. Never report a successful commit if the database did not confirm it.

The adapter locks the matching progress row with SELECT ... FOR UPDATE, compares
work, edition, revision and completed chapter, then inserts the publication before
the transaction callback returns. A stale revision returns without an insert.

This is a PostgreSQL-oriented SQL contract ($1 parameters and jsonb). Other
databases need a dialect adapter; do not interpolate values into SQL.

## Required schema

```sql
CREATE TABLE hoid_reader_progress (
  work_id TEXT NOT NULL,
  edition_id TEXT NOT NULL,
  revision BIGINT NOT NULL CHECK (revision >= 0),
  completed_through BIGINT NOT NULL CHECK (completed_through >= 0),
  PRIMARY KEY (work_id, edition_id)
);

CREATE TABLE hoid_answer_publications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  work_id TEXT NOT NULL,
  edition_id TEXT NOT NULL,
  progress_revision BIGINT NOT NULL,
  answer TEXT NOT NULL,
  receipt JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

The progress row must be updated through the same database so its row lock
serializes progress changes against publication. If progress is stored elsewhere,
this adapter does not provide an atomic guarantee.

## Scope and limitations

- The adapter only implements publication; progress reads and writes remain separate
  ports and must use the same transactional database for the guarantee to hold.
- The injected transaction manager is security-critical and must be tested against
  the chosen driver and database.
- The included tests use a deterministic fake transaction. They verify SQL ordering
  and fail-closed decisions, not real PostgreSQL locking or crash recovery.
- The answer and receipt are persisted; private EPUB content is not included by this
  adapter unless a caller incorrectly places it in the answer or receipt.
- A production deployment still needs migrations, retention policy, access control,
  and integration tests against a real database.

Run the unit contract tests with:

```bash
node --test src/hoid/integration/sqlReleaseStore.test.cjs
```
