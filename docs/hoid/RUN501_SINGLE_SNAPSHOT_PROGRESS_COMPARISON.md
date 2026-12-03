# Run 501 — Single-snapshot evidence/progress comparison

## Change

Add `compareEvidenceSectionsToProgress` to compare a batch of evidence section IDs against one reader progress section using one validated manifest snapshot.

- Prevents per-claim comparisons from accidentally mixing manifest snapshots.
- Resolves all ordinals from the same manifest; callers provide only section IDs.
- Unknown evidence/progress positions yield `incomparable`.
- Empty, duplicate, sparse, accessor-backed, or malformed batches fail closed.
- The API returns comparison metadata only; it does not authorize or render claims.

## Trust boundary

The host must supply an authenticated/current manifest and authoritative progress snapshot. This helper does not establish source availability, editorial truth, or semantic entailment. The caller must reject any result other than `same-or-before` before exposing an evidence-backed claim, and must bind the decision to the same snapshot used for rendering.

## Tests

Synthetic tests cover same-snapshot ordering, unknown positions, malformed batches, accessor non-execution, and hostile manifest proxies. No EPUB passages or protected narrative text are included.

## Validation

Tests are added but have not yet been executed. No CI success is claimed.
