# Hoid — narrative dependency graph (v1)

## Purpose
Represent cross-work narrative relationships without storing or reproducing copyrighted passages. Each edge is a claim whose disclosure requires explicit reading thresholds across every relevant work and edition.

## Contract
An edge contains:
- stable `edgeId`;
- `fromWorkId` and `toWorkId`;
- a controlled relation type;
- one or more edition-specific `gates` (`workId`, `editionId`, `throughUnit`);
- opaque `evidenceIds` resolving only to separately authorized, provenance-checked evidence;
- a review `status`.

Only `verified` edges can be disclosed. Draft, quarantined, unknown, malformed, and unprovenanced edges are denied.

## Disclosure rule
For every gate, trusted progress for the exact work+edition must exist and its `completedThrough` ordinal must be at least `throughUnit`. All gates are conjunctive (AND), never alternatives. Missing progress, stale revisions, unknown editions, or invalid objects fail closed.

The progress map must be built by the authenticated progress repository after verifying its current revision. Do not accept client-supplied progress as authoritative. Re-check the progress revision immediately before publication; if it changed, discard the answer and evaluate again.

## Important boundaries
- Unit ordinals are edition-specific and must come from an imported table of contents; never infer chapter numbers across editions.
- A relation is not proof: `evidenceIds` must resolve to authorized evidence with provenance and semantic support.
- This module decides disclosure eligibility only. It does not generate prose, fetch passages, or call an LLM provider.
- Unknown cross-work prerequisites must be represented as additional gates or the edge remains quarantined.
- Do not use this graph to infer reading order automatically. Recommendations require a separate policy and explicit reader preferences.
- No EPUB content or verbatim passages belong in this index.

## Validation
Run with Node's built-in test runner:
`node --test packages/hoid-core/narrative-dependency-graph.test.mjs`

The module is provider-neutral and has no runtime dependencies.
