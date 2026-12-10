# Hoid in-memory atomic release reference

## Purpose

This module is an executable reference for the `publishAnswerIfCurrent` port used by the answer coordinator. It demonstrates the required compare-and-release semantics without choosing a database or provider.

## Contract

The release operation accepts an answer, its review receipt, and the exact immutable progress snapshot used during retrieval and review. It compares work, edition, revision, and completed chapter boundary against the current authoritative state. It appends the answer only when every field still matches.

The compare and append contain no asynchronous boundary or user callback. A stale snapshot returns `{ published: false, reason: 'stale_progress' }` and produces no publication.

## Critical limitation

`createInMemoryReleaseStore()` is process-local and volatile. Its synchronous critical section is atomic only within this single JavaScript process. It is **not** safe for multiple workers, server instances, restarts, or durable user data. Never use it as production persistence.

A production adapter must implement the same contract with a database transaction, conditional write/CAS, or equivalent serialization primitive. The database must commit the progress comparison and publication record together. A read followed by a separate insert is insufficient.

## Run tests

```bash
node --test src/hoid/integration/inMemoryReleaseStore.test.cjs
```

All fixtures use synthetic work and edition IDs. No EPUB bytes, chapter prose, plot summaries, or private source data are included.
