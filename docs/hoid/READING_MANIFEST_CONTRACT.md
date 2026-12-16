# Hoid reading manifest contract

## Purpose

A reading position is meaningful only relative to a specific work, edition and
manifest revision. Chapter numbers alone are not stable identifiers: editions
can rename, split, merge or reorder chapters and may contain interludes,
front matter and appendices.

## Metadata contract

A manifest contains:

- `workId`: stable catalogue identifier;
- `editionId`: exact edition/format/language identity;
- `revision`: immutable identifier for the normalized table of contents;
- `units`: ordered metadata records with stable `unitId`, `kind`, display
  `label` and contiguous one-based `ordinal`.

Accepted unit kinds: prologue, chapter, interlude, epilogue and appendix.
No narrative passages, quotations, summaries or EPUB payloads belong in this
contract.

## Progress authorization

A persisted cursor must match all of `workId`, `editionId` and
`manifestRevision`. Its `unitId` must exist in that exact manifest. A stale
cursor is rejected; it is never guessed or remapped to a similarly numbered
chapter.

The returned ordinal is a position within one edition only. It must not be
compared across works or editions. Cross-work spoiler policy belongs to a
separate, versioned dependency graph and evidence authorization layer.

## Security boundary

The validator rejects accessors, unexpected keys, class instances, sparse
arrays, duplicate identifiers and excessive unit counts. It is not a sandbox
for hostile JavaScript Proxies. Production adapters must parse bounded JSON
from a trusted transport boundary before calling this module.

## Source and rights policy

The catalogue may record user-supplied EPUB metadata and navigation structure.
Do not commit EPUB bytes, extracted full text or long protected passages.
Original summaries require evidence provenance and their own spoiler
authorization; this manifest deliberately stores none.

## Current limitation

This module validates metadata supplied to it. It does not read EPUBs, verify
that a file exists, authenticate a reader, persist progress, calculate file
hashes, or prove that a chapter's contents are available. Those are separate
adapters and must fail closed.
