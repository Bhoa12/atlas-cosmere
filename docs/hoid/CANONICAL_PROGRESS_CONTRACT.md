# Canonical reader progress contract

## Scope

A progress snapshot belongs to exactly one authenticated reader, work, edition, and verified reading manifest. It is not a global chapter number and must never be reused across editions.

## Canonical shape

`normalizeProgressSnapshot(snapshot, manifest)` accepts exactly:

- `readerId`
- `workId`
- `editionId`
- `manifestDigest`
- `revision` — positive, monotonically increasing integer assigned by the persistence layer
- `completedUnitIds` — explicit set of completed manifest unit IDs

The manifest supplies `workId`, `editionId`, `digest`, and the complete `unitIds` list.

## Critical semantics

1. Completion is an explicit set, not a scalar chapter frontier. Gaps remain gaps; non-linear interludes and skipped chapters are not silently marked read.
2. A unit is eligible only when its ID exists in the exact verified manifest for the selected edition.
3. Changing work, edition, or manifest digest invalidates the snapshot.
4. The validator rejects accessors, symbols, unknown fields, duplicate IDs, malformed IDs, Unicode Cc control characters (including C0, DEL, and C1), and unsafe revisions.
5. The returned snapshot is detached and frozen. This is in-process immutability, not process isolation.
6. This module does not authenticate the reader, persist progress, establish monotonic revisions, or authorize evidence.

## Required persistence contract

A production repository must:
- derive `readerId` from the authenticated server session, never from client input;
- serialize writes per reader/work/edition;
- increment revision atomically;
- reject stale expected revisions;
- bind manifest digest and edition in the same transaction;
- perform answer release using compare-and-swap in the same database transaction.

A process-local implementation is test-only. PostgreSQL migrations and transactional adapters remain separate work.

## Spoiler boundary

This contract validates structural progress only. It is not a semantic spoiler detector and does not prove that a claim is supported by evidence. Retrieval authorization, claim provenance, semantic spoiler review, and atomic publication remain mandatory downstream gates.

## Tests

Run:

```sh
node --test src/hoid/progress/progressContract.test.cjs
```

All fixtures use synthetic identifiers. No EPUB bytes, excerpts, summaries, or plot facts belong in this module.
