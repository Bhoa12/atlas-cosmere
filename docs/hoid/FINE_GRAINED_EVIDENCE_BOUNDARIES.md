# Fine-grained evidence release boundary

`authorizeEvidenceByBoundary` is a provider-neutral, fail-closed gate for evidence with edition-specific boundary ordinals.

## Contract

- `progress` contains one unique `workId` and non-negative safe-integer `maxBoundary` per work.
- `evidence` carries a `workId` and non-negative safe-integer `boundaryOrdinal`.
- Evidence is released only when its work has explicit progress and its ordinal does not exceed that work's ceiling.
- Duplicate or sparse progress fails the entire decision closed; sparse or invalid evidence is rejected.
- Boundary ordinals must be generated from a verified map for the exact edition. This helper cannot establish locator authenticity, factual support, rights, or semantic spoiler safety.

Use finer boundaries than chapters where available (for example, scene/section boundaries). When no trustworthy map exists, do not manufacture ordinals: abstain or use the stricter chapter-level gate. Revalidate progress at publication time to address concurrent reader progress changes.

No EPUB prose is stored or emitted by this module.
