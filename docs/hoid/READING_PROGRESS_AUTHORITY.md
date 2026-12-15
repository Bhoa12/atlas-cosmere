# Reading Progress Authority

## Boundary

The mobile client may report a reading position, but it never chooses the reader identity or defines the spoiler boundary. The server obtains identity from its authenticated session and resolves the edition against a verified catalog.

## Command

`recordReadingProgress` accepts only:

- `bookId`
- `editionId`
- `manifestRevision`
- `chapterOrdinal` (zero-based)
- `expectedRevision`

Unknown fields, accessors, invalid identifiers, unverified editions and out-of-range positions are rejected.

## Persistence contract

The `compareAndAdvance` port MUST atomically compare the stored revision and advance the position in one database transaction. A conflict is a normal rejection, not a retry with a silently refreshed revision. The adapter must also reject backwards movement; deliberate rewinds belong to a separate, explicit command that increments the revision and invalidates outstanding answer snapshots.

## Spoiler safety

Every answer request must bind to the returned progress revision and edition manifest revision. Before publication, the runtime must re-read the authoritative progress and use a transactional compare-and-publish operation. A changed revision, missing authority, or unverified edition means no narrative output.

## Current implementation boundary

This module defines and tests the application service and its ports. It does not claim to provide authentication, a database adapter, an EPUB ingestion pipeline, or a production HTTP endpoint. Those adapters remain separate implementation work.
