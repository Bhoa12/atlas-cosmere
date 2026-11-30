# Run 447 — trusted narrative graph preview gate

## Purpose

Run 446 introduced an exact-unit narrative graph projection. That projection verifies each claim package signature and filters every evidence item through source identity, first-safe-appearance, unlock and live exact-unit progress. It is intentionally not a production authority.

Run 447 adds a composition gate for reviewer-only graph previews. The gate invokes the existing trusted-host promotion authority before constructing a graph. That authority independently verifies:

1. The out-of-band, repository-scoped bootstrap root.
2. The rollback-resistant trust-registry revision floor.
3. The complete editorial review bundle and its packet receipts.
4. The independent whole-bundle reviewer quorum.
5. The per-packet reviewer signatures.
6. Protected GitHub review against the exact base/head commit pair.
7. The authoritative promotion progress snapshot.

The graph builder then independently verifies each exact-unit claim signature and applies the exact-unit spoiler policies against the durable reader ledger.

## Bundle-to-claim binding

Every signed exact-unit package must map to an `atomic-claim` draft ID present in the same promotion plan. Its statement, intent, epistemic assertion kind and evidence cardinality must match that exact reviewed draft. Duplicate packages, duplicate packet references, altered claim text and claims absent from the reviewed bundle are rejected before trust or graph work begins. The graph runtime then independently validates the package's exact source, first-safe-appearance and unlock policies.

The signature context is constructed by the gate from the validated promotion request and plan. Callers cannot supply a second, mismatched context.

## Bootstrap race protection

The gate loads the pinned bootstrap configuration before invoking the trusted-host authority and again after authorization. The configuration fingerprint must remain identical across both reads and must equal the fingerprint returned by the authority. A root rotation or configuration change during composition discards the preview.

## Status semantics

A successful result is named `review-authorized-preview`, not `production-ready`.

It guarantees that the complete bundle has passed the existing review and protected-source-control authorization checks for this exact plan, and that each projected claim independently passes exact-unit signature and spoiler checks.

It does **not** mean that the editorial PR has been merged, that a post-merge activation receipt exists, or that the production knowledge registry has been written. The result always carries:

- `productionActivation: "not-activated"`
- `promotionAllowed: false`
- `productionWritePerformed: false`

This module is not wired into the user-facing conversation composition. The production answer host remains the only authority for visible answers and citations.

## Provider boundary

The module does not call a model or network provider. The host may pass only `projection.toProviderView()` to a later provider adapter. Alias resolution remains host-side; selected claim IDs must be sent back through the existing exact-unit answer runtime before presentation.

No provider receives source locators, chapter IDs, document hashes, trust-registry metadata, reviewer identities or hidden-claim counts.

## Failure policy

All failures are closed. Missing bootstrap, invalid signatures, insufficient independent quorum, stale or mismatched protected review, trust revision rollback, bundle/claim mismatch, changed bootstrap fingerprint, unavailable progress or graph integrity errors return a blocked/withheld result. No partial graph is returned.

## Tests

`trustedNarrativeKnowledgeGraphPreview.test.ts` covers:
- membership of every projected claim in the reviewed bundle;
- duplicate and malformed packet rejection;
- agreement between the trusted-host authorization and the exact plan;
- independent reviewer quorum enforcement;
- exact PR head binding;
- rejection of any claim that production was written.

The tests use synthetic IDs and metadata only. They do not create or promote Cosmere facts.

## Source and copyright boundary

This change adds no EPUB, XHTML, source passage or narrative claim. It does not modify reader progress, the bibliography, the editorial staging bundle or production registries.
