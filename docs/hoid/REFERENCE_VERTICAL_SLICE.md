# Hoid reference vertical slice: atomic release contract

This follow-up tightens the publication boundary of the reference vertical slice.

## Contract

The coordinator reads progress before retrieval and revalidates it after independent
review. That second read is an early stale-work check, **not** an atomicity guarantee.
The final port is named `publishAnswerIfCurrent` and receives the exact immutable
`expectedProgress` snapshot (work, edition, revision, completion boundary).

The adapter must compare persisted progress and release the answer in one database
transaction or equivalent compare-and-swap operation. If the revision does not
match, it must return `{ published: false }` and perform no release.

The coordinator requires this port to be synchronous at the process boundary.
Thenables are rejected. This does not make an arbitrary remote adapter atomic:
the adapter must prove the conditional release committed before returning success.

## Adapter obligations

- Enforce expected work and edition in the same transaction.
- Compare the exact monotonic progress revision.
- Persist/release only if the comparison succeeds.
- Return `{ published: true }` only after commit.
- Return `{ published: false }` on stale revision without releasing.
- Never treat the preceding `readProgress` call as the CAS itself.

## Verification

```sh
node --test src/hoid/integration/answerWithSafety.test.cjs
```

Tests use synthetic identifiers only. They validate orchestration contract behavior,
not a real database transaction or production storage adapter.

## Explicit non-goals

This remains unwired to Expo and does not provide EPUB ingestion, durable progress,
semantic entailment, or a proven spoiler classifier.
