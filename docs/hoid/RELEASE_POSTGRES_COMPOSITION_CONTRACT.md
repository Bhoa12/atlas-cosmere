# Hoid release-to-PostgreSQL composition contract

Status: static review + synthetic contract harness; not a production integration.

Reviewed 2026-12-25 against the exact GitHub file blobs listed in
`postgres-transaction-composition-contract-harness.test.mjs`.

## Open dependencies (not imported)

- PR #775 provides `publishAnswerAtomically` and `validateAnswerRelease`.
- PR #777 provides `createPostgresAnswerPublicationPort`, the publication
  migration, and a separate PostgreSQL/RLS integration test.
- PR #778 is a follow-up stacked on #777 and corrects grants in the unbound
  reader RLS test. It is not assumed to be present in #777's branch.

The narrow adapter protocol is structurally compatible:
`publishAnswerAtomically` calls `transaction.run(work)`; inside the callback
it calls `readAuthorizationSnapshot()` and `insertPublishedAnswer(row)`.
The PostgreSQL adapter exposes those same three operations and maps the
publication row's work, edition and progress revision to its locked scope.

## Verified limitation

The #777 PostgreSQL integration test applies
`migrations/hoid/001_answer_publication.sql`, but does not apply
`002_reader_row_level_security.sql`. RLS is tested separately. The current
composition therefore does not prove that the publication transaction is
executed under a correctly provisioned per-reader database login with the
RLS migration active.

The #777 adapter receives `subjectId` from its constructor. The production
composition must derive it only from authenticated server context and ensure
the PostgreSQL connection's immutable `session_user` maps to the same subject.
A shared database login cannot provide per-reader isolation under the reviewed
RLS policy.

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
- It does not make #775, #777, or #778 integrated.

Run:

```sh
node --test packages/hoid-core/postgres-transaction-composition-contract-harness.test.mjs
```
