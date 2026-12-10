# Async transactional answer release

The synchronous `answerWithSafety` coordinator cannot directly compose with
an SQL adapter whose transaction commits asynchronously. Treating a Promise as
a synchronous publication is unsafe; rejecting every Promise also makes the
SQL adapter unusable through that coordinator.

`answerWithTransactionalSafety` is the async composition boundary. It awaits
`publishAnswerIfCurrent` and reports `published` only after the adapter
resolves with `published: true`.

## Required adapter contract

- Compare work, exact edition, progress revision and completed chapter boundary
  against authoritative persisted state.
- Perform comparison and publication in one database transaction/CAS.
- Resolve only after commit confirmation.
- Reject on rollback or indeterminate commit outcome. The coordinator blocks
  and never claims success in that case.
- Use the same transactional consistency domain for progress and publication.

The preceding progress read is an early check, not the atomic guarantee.
Semantic spoiler review and evidence authorization remain separate mandatory
gates. This module does not claim that a reviewer is semantically correct.

Run: `node --test src/hoid/integration/answerWithTransactionalSafety.test.cjs`
