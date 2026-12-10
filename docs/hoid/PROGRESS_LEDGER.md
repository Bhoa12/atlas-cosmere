# Hoid reader progress ledger

This module is a provider-neutral, dependency-free core. It stores progress per
(workId, editionId), and accepts chapter identifiers only from a separately
verified reading outline. It does not infer chapter order from publication
dates or from Cosmere continuity.

## Contract

- `revision` is a monotonically increasing optimistic-concurrency token.
- Every write supplies `expectedRevision`; stale writes fail closed.
- `complete_through` advances the completed boundary.
- `set_current` may select only an already completed chapter or the next
  chapter, never an arbitrary future location.
- `rewind_to` lowers the completed boundary immediately.
- Chapter identifiers are opaque stable IDs supplied by a verified edition
  manifest. A changed edition must use a different `editionId`.

The module returns new immutable state and never persists it. A storage adapter
must provide atomic compare-and-swap semantics around the revision check.

## Spoiler boundary

This ledger is necessary but not sufficient for spoiler prevention. Before
answer publication, evidence must independently prove its source, edition,
chapter interval and spoiler dependencies. Unknown ordering, missing evidence,
stale progress, or unavailable source content must result in refusal or a
spoiler-safe clarification. A chapter being structurally before the reader's
boundary does not prove that a summary or cross-book reference is spoiler-free.

## Privacy

Only identifiers, progress metadata and timestamps belong in this ledger.
Do not store EPUB chapter bodies, extracted passages, or copyrighted full text.
The private EPUB files remain local; no book content is committed to this repo.

## Tests

Run with Node.js built-in test runner:

```sh
node --test src/hoid/progress/progressLedger.test.cjs
```

The tests use synthetic chapter identifiers, not the user's private EPUBs.
