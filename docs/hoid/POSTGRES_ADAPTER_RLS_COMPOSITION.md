# Hoid PostgreSQL publication adapter + RLS composition harness

## Purpose

This harness executes the actual PostgreSQL answer-publication adapter and both SQL migrations from the exact unmerged dependency snapshot at PR #778 head `4be53369ac41aba8571cb74adbdab432076075d4`. That snapshot is based on PR #777, which in turn is based on PR #776.

The dependency is checked out into a separate workflow directory. No source from #776, #777, or #778 is copied into this branch, and none of those PRs is treated as merged or integrated into `main`.

## What the real PostgreSQL 16 test proves

- Migration 001 creates the progress and published-answer tables.
- Migration 002 enables and forces RLS and resolves the reader subject from immutable `session_user` through the principal-binding table.
- Two distinct, non-superuser, non-BYPASSRLS login roles are provisioned and bound to separate synthetic subjects.
- The actual adapter from the pinned dependency snapshot publishes for the matching database login and subject.
- The second login cannot read the first reader's published answer or progress.
- A deliberate composition mismatch (reader B's database login paired with reader A's server-supplied subject) fails closed because the RLS-filtered progress row is absent.
- A direct attempt by reader B to insert an answer for reader A is rejected by RLS after table-level INSERT/UPDATE privileges are granted, so the denial is attributable to the row policy rather than an earlier SQL privilege check.

The test uses synthetic work, edition, progress, and evidence identifiers only. It stores no EPUB bytes, passages, Q&A content, summaries, theories, or embeddings.

## Dependency and integration limits

- PR #776 remains an open, unmerged implementation dependency.
- PR #777 remains an open, unmerged RLS dependency stacked on #776.
- PR #778 remains an open, unmerged test-grant correction stacked on #777.
- The workflow pins #778's exact head SHA; it does not follow a moving branch.
- This test demonstrates the adapter/migration composition under synthetic PostgreSQL login identities. It does not authenticate application sessions, prove safe production connection-pool provisioning, or connect the complete Hoid policy pipeline, private catalogue, evidence authorization, claim verifier, and provider-neutral generation port.
- The adapter's `subjectId` must still be supplied only by trusted server composition after authentication. RLS is an independent database backstop, not an authentication mechanism.
- The adapter uses `INSERT ... ON CONFLICT DO UPDATE`; the test roles therefore require table-level UPDATE as well as INSERT/SELECT. The test revokes table, sequence, and schema privileges before dropping temporary roles.
- This is a contract/integration harness on a branch based directly on `main`, not a production integration or merge of its dependencies.

## Run

The dedicated GitHub Actions workflow starts PostgreSQL 16, checks out the pinned dependency snapshot, and runs:

```sh
node --test packages/hoid-core/postgres-rls-publication-composition.integration.test.mjs
```

A successful run validates only the scope described above. Report the exact head SHA and hosted workflow conclusion; never infer success from workflow configuration or from the dependency PRs' separate CI runs.
