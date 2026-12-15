# Hoid source verification state machine

## Purpose

The catalogue is not proof that a source file is present, readable, parsed, or safe to retrieve. This contract makes those claims explicit and monotonic.

## States

1. `declared-index`: title and source membership were declared by the user or catalogue. No file access is implied.
2. `located`: an opaque private storage reference, byte length, and SHA-256 are available.
3. `parsed`: the EPUB container and package document were parsed successfully.
4. `manifest-verified`: a stable reading-unit manifest and digest were produced.
5. `indexed`: a derived index exists, tied to the manifest digest, and follows the `metadata-and-original-summaries` content policy.

Each transition advances exactly one state and requires stage-specific evidence. Skips, downgrades, incomplete evidence, unknown fields, accessors, and unsafe identifiers fail closed.

## Source classes

- `private-epub`: a user-supplied source whose bytes must remain private.
- `public-candidate`: a publicly announced work that is not thereby present in the user's private library.

A public candidate cannot be advanced through private-ingestion states by this contract. A public release announcement must never be treated as an uploaded EPUB or a verified reading manifest.

## Spoiler boundary

A verified manifest describes structure, not narrative authorization. Runtime retrieval must still intersect:
- the authenticated reader,
- work and edition,
- completed unit IDs,
- evidence provenance and coverage,
- the current progress revision.

A source being `indexed` does not grant permission to reveal all of its contents.

## Copyright and provenance

The index policy is limited to metadata and original summaries. Do not store or publish verbatim protected book text. Every original summary must retain source-unit provenance and its own review status. If the underlying passage cannot be accessed, mark the evidence unavailable; do not infer its contents.

## Current catalogue interpretation

The declared private catalogue remains the user's 17 listed Cosmere EPUB works and Roshar collection (five main novels, *Danzante del Filo*, and *Esquirla del amanecer*). Their declared presence is not upgraded by this contract: no original EPUB bytes were accessed during this implementation.
