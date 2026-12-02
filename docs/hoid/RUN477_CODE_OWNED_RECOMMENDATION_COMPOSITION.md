# Run 477 — code-owned recommendation composition

## Objective

Remove renderer and assignment injection from the recommendation path. The bridge now obtains both the recommendation assignments and the evidence runtime from immutable, code-owned production registries.

## Changes

- HoidEvidenceRuntime no longer exports a generic recommendation-renderer capability factory. A runtime created from arbitrary caller configuration cannot be promoted into the recommendation bridge's authority.
- renderHoidInvestigationRecommendations accepts only reader context, a branded priority plan, and the current progress projection. It rejects extra assignments or renderer properties.
- The bridge reads HOID_INVESTIGATION_RECOMMENDATION_ASSIGNMENTS and creates HoidEvidenceRuntime internally through createHoidEditorialRuntime(null), which uses only the code-owned editorial registry.
- The bridge fails closed while either registry is empty or the local runtime cannot be constructed.
- createHoidProductionInvestigationRecommendationService composes evidence-authorized recommendations with structured rationales. Its request accepts no renderer, assignment list, provider prose, or claim body.
- Service and ready execution objects carry process-local identity markers; cloned or serialized values cannot be reused as trusted UI results.
- Bridge and rationale tests use synthetic evidence metadata and a test-only mocked registry boundary. Production registries remain empty.

## Security model

- A model/provider can select approved IDs in other runtime paths, but it cannot supply the renderer or the assignment registry for investigation recommendations.
- Review digests detect drift; they do not authenticate reviewer identity. The production registries remain code-reviewed artifacts.
- A recommendation is emitted only after the local runtime revalidates exact edition-bound evidence and the completed-through progress watermark.
- A cursor on chapter N authorizes only completed chapters through N-1.
- The service does not generate narrative prose. It returns only original editorial claims that the local evidence runtime has authorized, plus structured rationale metadata.
- If either production registry is empty, the service is unavailable. No Cosmere claims are added in this run.

## Validation

The dedicated workflow runs runtime and attestation tests, coverage and prioritization, bridge and rationale regressions, composition/service tests, strict TypeScript, and git diff --check.

A run is validated only after GitHub Actions succeeds on the final branch HEAD.

## Source handling

No EPUB/XHTML passages are extracted, copied, or uploaded. Tests use synthetic original summaries and verified manifest metadata only. The private EPUBs remain a catalogue of sources; no passage is claimed to have been consulted in this run.

## Isolation

- Branch: feat/hoid-ia-core-run477
- Base: feat/hoid-ia-core-run476
- Starting commit: e74478cffab1711596b4ecff1e6d0bd8c71f26d7
- No merge, auto-merge, or writes to main or earlier branches.
