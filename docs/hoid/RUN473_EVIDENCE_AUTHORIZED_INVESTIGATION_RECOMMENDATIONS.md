# Run 473 — evidence-authorized investigation recommendations

## Goal

Turn the metadata-only priority plan from Run 472 into a user-facing recommendation only when a reviewed subject/domain/topic assignment points to an existing, approved recommendation claim and the local evidence runtime authorizes that claim against the current reading progress.

## Trust boundaries

1. The coverage planner now brands its exact in-memory projection. A serialized or cloned projection is not accepted by the prioritizer.
2. The prioritizer brands its exact in-memory priority plan and carries the subject fingerprint. A serialized or cloned plan cannot be consumed by the recommendation bridge.
3. An editorial assignment binds one subject fingerprint, canonical investigation domain/topic, and claim ID. Its integrity and review digests detect accidental drift. They are not cryptographic signatures and do not authenticate the reviewer; assignments remain code-reviewed registry data.
4. The cursor facade brands only projections returned after v2 snapshot validation. The bridge rejects serialized/cloned projections, recomputes the subject and progress fingerprints plus the exact book-scope fingerprint, and rejects stale plans before rendering.
5. The renderer must be backed by `HoidEvidenceRuntime.renderApprovedClaimById`. The runtime independently requires an approved claim with intent `recommend`, canonical evidence, verified original summaries, first-safe-appearance completion and the explicit evidence-unlock watermark.
6. The bridge validates the returned claim ID, segment provenance, evidence IDs, exact edition-bound locators, unlock watermarks and selected-work coverage before exposing the recommendation.

## Provider independence

The recommendation bridge accepts a narrow `HoidApprovedRecommendationRenderer` contract. The production implementation is the local `HoidEvidenceRuntime`; the bridge does not call an LLM, provider SDK, network endpoint or selector. A model cannot author recommendation prose. The runtime returns only original editorial text already present in an approved claim.

## Fail-closed behavior

- Invalid or cloned coverage/priority capabilities are rejected.
- Subject, progress revision, progress fingerprint or book-scope mismatch rejects the plan.
- Invalid assignment objects, duplicate subject/topic mappings or malformed renderer output produce no recommendation.
- A runtime abstention simply omits that candidate.
- A cross-work recommendation must have evidence from every selected work.
- Every source locator must resolve to the registered edition manifest; every evidence unlock watermark must already be reached.
- No recommendation is produced from a missing editorial assignment or unavailable claim.

## Production data status

`HOID_INVESTIGATION_RECOMMENDATION_ASSIGNMENTS` is intentionally empty. The production editorial knowledge and approved-claim registries are also empty until original summaries have been checked against accessible private source passages and reviewed. Therefore this run builds and tests the bridge but does not add Cosmere facts, summaries, or live recommendations.

The synthetic tests use validated synthetic cursor snapshots, manifest metadata and synthetic approved-renderer responses only. No EPUB, XHTML, chapter text, or protected passage is read, copied, extracted, or uploaded.

## Validation

The dedicated workflow runs:

- `investigationCoverage.test.ts`
- `investigationPrioritization.test.ts`
- `investigationRecommendationBridge.test.ts`
- strict TypeScript for the new contracts and their dependencies
- `git diff --check`

Do not mark this run validated until GitHub Actions finishes on the final branch HEAD.

## Isolation

- Branch: `feat/hoid-ia-core-run473`
- Base: `feat/hoid-ia-core-run472`
- Base commit: `1eae3f8ef7ac9838bd1da9e1d1b0777aee46482f`
- No writes to `main` or any earlier Run branch.
- No auto-merge and no merge operation.
