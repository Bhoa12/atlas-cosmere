# Reader session snapshot

This boundary binds a reading decision to one work, one exact edition, one verified chapter-manifest revision and one progress revision.

## Contract

- `workId`, `editionId`, `manifestRevision`, and `progressRevision` are opaque non-empty identifiers.
- `chapterCount` is the positive chapter count of the verified manifest.
- `completedOrdinal` is a 1-based completed-chapter boundary, or zero before the first chapter.
- A chapter evidence locator is eligible only when its work, edition and manifest revision match exactly and its ordinal is no greater than the captured boundary.
- Any unknown, malformed, accessor-backed or out-of-range value is rejected.

## Consistency requirement

`isSameReaderSession` detects a changed progress or manifest snapshot. It is a precondition check, not an atomic publication primitive. Production storage must implement compare-and-swap or a transaction that checks `progressRevision` and publishes in the same atomic operation.

## Privacy

The contract stores identifiers and counters only. It must not store EPUB text, excerpts, summaries or provider prompts. A declared bibliography entry is not a verified manifest and cannot authorize evidence by itself.
