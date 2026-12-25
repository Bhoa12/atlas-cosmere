# Hoid release-to-PostgreSQL composition contract

Status: static review + synthetic contract harness; not a production integration.

Reviewed 2026-12-25 against the exact GitHub file blobs listed in
`postgres-transaction-composition-contract-harness.test.mjs`.

## Open dependencies (not imported)

- PR #775 provides `publishAnswerAtomically` and `validateAnswerRelease`.
- PR #777 provides `createPostgresAnswerPublicationPort` and the publication
  migration. Its PostgreSQL integration test applies
  `001_answer_publication.sql`, not the RLS migration.
- PR #778 is stacked on #777 and corrects grants in the unbound-reader RLS
  test. Its successful CI is for its own head and does not change #777.
- PR #811 adds a live PostgreSQL 16 evidence-store RLS test, but its recorded
  head run failed; it is not evidence of a passing production isolation path.
- PR #814 explicitly verifies the runtime connection identity
  (`current_user` and `session_user`) using least-privileged
  `hoid_it_runtime` credentials. Its CI passes for its own head, but it is
  stacked on #813 and is not part of #777 or this harness.
- PR #784 tests a two-session publication/progress race using #776's adapter.
  It validates one serialization order; its own body explicitly leaves
  deployment RLS/grants and authentication as separate release gates.

The narrow adapter protocol is structurally compatible:
`publishAnswerAtomically` calls `transaction.run(work)`; inside the callback
it calls `readAuthorizationSnapshot()` and `insertPublishedAnswer(row)`.
The PostgreSQL adapter exposes those same three operations and maps the
publication row's work, edition and progress revision to its locked scope.

## Verified limitation

The #777 PostgreSQL integration test applies
`migrations/hoid/001_answer_publication.sql`, but does not apply
`002_reader_row_level_security.sql`. RLS is tested in separate proposals.
The current composition therefore does not prove that the publication
transaction is executed under a correctly provisioned per-reader database
login with the RLS migration active.

The #777 adapter receives `subjectId` from its constructor. The production
composition must derive it only from authenticated server context and ensure
the PostgreSQL connection's immutable `session_user` maps to the same subject.
A shared database login cannot provide per-reader isolation under the reviewed
RLS policy. #814 addresses runtime identity in a separate stacked branch, but
does not make that branch a dependency of this harness.

## What this harness proves

- The reviewed source snapshots declare a matching transaction-port method
  surface.
- A synthetic adapter implementing that surface can exercise the intended
  read -> validate -> insert -> commit protocol.
- Progress drift and commit failure must not result in a published outcome.

## What it does not prove

- It does not import either open PR branch or execute their implementation.
- It does not prove PostgreSQL isolation, RLS grants, transaction retries,
  serialization behavior, or a two-reader race.
- It does not implement authentication, catalogue resolution, chapter-level
  evidence authorization, generation, semantic claim verification, or final
  answer release.
- It does not make #775, #777, #778, #784, #811, or #814 integrated.

Run:

```sh
node --test packages/hoid-core/postgres-transaction-composition-contract-harness.test.mjs
```
