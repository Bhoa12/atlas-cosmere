# Reading context integrity

The conversation kernel accepts reading progress only when every work entry is explicit and unambiguous.

## Required shape

Each entry in `readingContext.progress` contains exactly:

- `workId`: stable catalogue identifier.
- `editionId`: edition/translation identifier.
- `manifestRevision`: immutable chapter-manifest revision.
- `chapter`: non-negative completed chapter ordinal; zero means no numbered chapter has been completed.

The enclosing context has a non-negative safe-integer `revision` used by the publication compare-and-swap contract.

## Invariants

- A work appears at most once in one reading context. Multiple editions of the same work must not be merged into one ambiguous permission.
- Missing edition or manifest identity is rejected; titles and display names are not security identifiers.
- Chapter ordinals must be safe integers and cannot be negative.
- Unknown fields are rejected so a future caller cannot smuggle an alternate progress interpretation through an older kernel.
- The kernel snapshots input before this validation, so accessors and proxies are rejected at the trust boundary.

This validates the shape and identity of progress, not the authenticity of the catalogue manifest or the semantic safety of retrieved passages. Those remain separate responsibilities.
