# Conversation Kernel snapshot integration

This branch is based on the isolated Conversation Kernel proposal. It does not update that proposal's branch, `main`, or any other existing ref.

## Change

The kernel now uses a bounded JSON-only snapshot at every adapter boundary:

1. Snapshot and validate the caller request before reading fields.
2. Snapshot retrieval output before checking evidence.
3. Snapshot the generation input and model output.
4. Snapshot the evaluation input and verdict.
5. Snapshot the publication request and publication receipt.

Snapshots are detached, recursively frozen, and reject proxies, accessors, symbols, hidden properties, sparse arrays, custom prototypes, cycles, non-finite numbers, non-JSON values, and oversized structures.

## Publication contract

A successful result requires both `published: true` and a non-empty publication identifier. The publication adapter must atomically compare the exact progress revision and commit the answer in the same transaction. The kernel's snapshot is not a substitute for that database guarantee.

## Scope and limitations

- The kernel is provider-neutral; model vendors remain behind `generate`.
- Retrieval authorization, semantic entailment, cross-work dependency completeness, and spoiler detection remain responsibilities of dedicated adapters.
- The tests use synthetic fixtures only.
- No EPUB bytes, excerpts, summaries, credentials, or copyrighted narrative text are included.
- This is Node.js server-side code and must not be imported into the Expo client bundle.

## Test

```bash
node --test src/hoid/core/conversationKernel.test.cjs src/hoid/core/conversationKernel.snapshot.test.cjs
```
