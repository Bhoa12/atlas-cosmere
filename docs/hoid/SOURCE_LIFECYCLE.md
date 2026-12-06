# Hoid source lifecycle

`src/hoid/sourceLifecycle.ts` models availability separately from bibliographic identity, evidence trust, and spoiler authorization.

## States

- `catalog-only`: title/asset metadata is known; no file access is asserted.
- `located`: an asset identifier has been resolved.
- `parsed`: parsing succeeded and a manifest revision is recorded.
- `evidence-ready`: a concrete evidence identifier, locator, and provenance identifier exist.
- `unavailable` / `parse-failed`: processing cannot currently support retrieval.

## Invariants

1. Transitions are explicit; invalid transitions return a typed failure.
2. Missing required metadata fails closed.
3. Catalog membership never implies file or passage access.
4. `evidence-ready` is a processing status, not proof of authenticity, truth, copyright clearance, or spoiler safety.
5. Every evidence item must separately pass provenance verification and the reader-progress spoiler policy before it reaches a generator.
6. Reprocessing or changing a manifest must invalidate/rebuild evidence records rather than silently reusing stale locators.

## Required regression matrix

Use synthetic identifiers only:

- catalog-only -> located succeeds with nonblank asset id.
- catalog-only -> parsed and located -> evidence-ready are rejected (no skipped stages).
- located -> parsed succeeds only with manifest revision.
- parsed -> evidence-ready succeeds only with evidence id, locator, and provenance id.
- parse failure/unavailable -> retry returns to catalog-only.
- malformed metadata and throwing accessors produce typed denial, never an uncaught exception.
- evidence-ready cannot be marked unavailable through this transition API; revocation should be a separate audited operation.

## Trust boundary

The transition function validates shape and sequencing only. Its caller must obtain asset location, parse results, provenance attestations, and evidence locators from trusted host-side components. It must not accept provider-generated assertions as proof. No private EPUB content or passage text belongs in this state record.
