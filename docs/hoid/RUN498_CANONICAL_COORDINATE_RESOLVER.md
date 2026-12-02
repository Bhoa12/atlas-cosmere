# Run 498 — Canonical reading coordinate resolver

This slice implements the metadata-only resolver and scoped comparator described in Runs 496–497.

## Contract
- A position resolves only by exact section ID within the exact book, edition, and manifest revision.
- Manifests must have unique section IDs and unique non-negative safe-integer ordinals.
- Unknown sections and scope mismatches are not guessed or mapped by chapter number.
- Coordinates are ordered only when book, edition, and manifest revision all match; otherwise comparison is `incomparable`.
- The resolver consumes no provider-generated ordinal and contains no narrative content.

## Validation
Synthetic Vitest cases cover exact resolution, stale revision, unknown section, duplicate IDs/ordinals, scoped comparison, and malformed coordinates. Tests have been added but are not claimed as executed in this change.

## Integration boundary
This is not yet wired to reader progress, source retrieval, editorial evidence, or HoidScreen. The trusted host must obtain the manifest and progress from the reader, then pass the resolved coordinate to the spoiler gate. A resolved coordinate alone is not evidence authorization.

No private EPUB passage or protected text is included.
