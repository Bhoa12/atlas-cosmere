# Hoid Evidence Registry

## Purpose
The registry maps original, independently reviewed summaries or source locations to stable evidence identifiers. It stores metadata and locators only; it must not store full copyrighted passages.

## Record contract
Each record binds an evidence ID to a work, edition, manifest revision, inclusive chapter range, source ID/revision, checksum and lifecycle status. A record is eligible only when its status is `verified`, its provenance verifier succeeds, and the reader has completed the entire chapter range.

## Fail-closed rules
- Registry errors, malformed records and provenance-verifier errors yield no evidence.
- Work, edition and manifest must match exactly.
- The full evidence chapter range must be at or before the reader's completed chapter.
- Duplicate evidence IDs are ignored after the first occurrence.
- Quarantined and revoked records are never returned.
- Text-bearing fields (`text`, `passage`, `content`) are rejected.

## Trust boundaries
`listRecords` and `verifyProvenance` are injected ports. The verifier must validate source identity, source revision/checksum and editorial review state; it must not delegate trust to the generation model. The registry does not authenticate readers or verify progress signatures: it consumes an already authenticated, authoritative progress snapshot.

## Current limitations
This is an executable in-memory orchestration contract, not a database implementation. No EPUB was ingested in this change. The supplied Cosmere and Roshar bibliography remains a catalog of intended sources only until the actual private files are mounted and their metadata/reading structure is inspected.
