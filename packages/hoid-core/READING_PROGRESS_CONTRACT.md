# Reading progress contract

This module defines the canonical progress boundary used by spoiler authorization.

## Invariants

- Progress is scoped to a canonical work ID **and** a specific edition ID.
- Only completed reading units advance `completedThrough`.
- Opening, selecting, or partially reading the current chapter does not mark it complete.
- Evidence is authorized only when its work and edition match and its unit ordinal is at or before the completed boundary.
- Revisions are monotonic. Stale writes and backwards progress updates are rejected.
- Unit ordinals are edition-specific; adapters must map EPUB navigation entries to stable unit IDs and ordinals before creating snapshots.

## Trust boundary

`createProgressSnapshot` validates shape; it does not authenticate a reader or make client-supplied values trustworthy. Production callers must load progress from an authenticated server-side repository. `evaluateProgressAdvance` is a pure compare-and-swap decision helper, not a database transaction. PostgreSQL must enforce the expected revision and update in one transaction.

## Spoiler policy

The current chapter is not considered completed until the user explicitly marks it complete (or a trusted reading integration provides an equivalent completion event). Missing or mismatched work/edition context fails closed.

## Data and copyright

Store bibliographic metadata, edition-specific navigation structure, and original evidence-backed notes only. Do not store or upload full EPUB text. This module contains no private EPUB content and makes no claims about unavailable passages.

## Test

`node --test packages/hoid-core/reading-progress-contract.test.mjs`
