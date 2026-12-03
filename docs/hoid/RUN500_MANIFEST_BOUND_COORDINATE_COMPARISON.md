# Run 500 — Manifest-bound section comparison

## Security finding

The previous coordinate comparator accepted caller-provided `ordinal` values. Shape validation alone could not prove that an ordinal belonged to the verified manifest; a forged low ordinal could therefore misrepresent a later section as earlier.

## Change

- Replace free-form coordinate comparison with `compareReadingSections(manifest, sectionIdA, sectionIdB)`.
- Both positions are resolved from one validated manifest snapshot.
- Callers cannot supply ordinals to this comparison operation.
- Invalid manifests, malformed IDs, and missing sections return `incomparable`.
- The resolver remains metadata-only and provider-neutral.

## Trust boundary

The manifest itself must still come from the trusted host and be bound to the current work, edition, and manifest revision. This helper does not establish editorial truth, source availability, or reader progress, and it does not authorize narrative claims by itself. The spoiler gate must compare verified evidence and authoritative progress using a coherent snapshot.

## Tests

Synthetic tests cover ordering, unknown sections, hostile manifest proxies, and an attempted forged ordinal. No EPUB passages, extracted text, or protected narrative material are included.

## Validation status

Tests have been added but were not executed in this change. CI status must be checked against the final PR head.
