# Retrieval adapter boundary

`retrieveThroughBoundary` is the narrow runtime seam between a provider-specific adapter and Hoid's provider-neutral retrieval result.

- Adapter output is treated as untrusted and passed through `validateRetrievalResult`.
- Adapter exceptions become the generic `unavailable/source-error` outcome. Exception messages are never surfaced.
- Malformed payloads are rejected; the boundary does not repair or infer missing fields.
- `not-checked` remains distinct from both retrieval success and source failure.

This is structural validation only. A `retrieved` result is not proof of provenance, factual support, or permission to reveal the passage. The host must independently bind source identity to an authenticated catalog/manifest, verify claim support, apply per-work progress policy, and revalidate freshness at publication.

Tests use synthetic identifiers and text only. They are authored for Vitest, but this repository currently has no test script or Vitest dependency; execution remains pending.
