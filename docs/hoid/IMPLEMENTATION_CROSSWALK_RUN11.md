# Hoid implementation crosswalk — Run 11

Status: architecture consolidation; documentation only.

## Purpose

The repository has accumulated multiple parallel Hoid contracts and implementation branches. This crosswalk maps the provider-neutral policy in the Run 11 design PR to existing implementation surfaces so follow-on work can extend them rather than create another competing gate.

## Existing implementation surfaces

The following paths were observed on `feat/hoid-pure-spoiler-evaluator-run510`. That branch is separate from this documentation branch; these components are not assumed to be merged into `main`.

| Concern | Existing implementation surface | Integration obligation |
|---|---|---|
| Work/edition/chapter identity | `chapterReference.ts`, `unitProgressCursor.ts` | Resolve identifiers only through a trusted, versioned catalog/manifest. |
| Progress snapshot and ledger | `unitProgressLedger.ts`, `unitProgressCoordinator.ts` | Carry a revision/fingerprint to the final publication boundary. |
| Evidence authorization | `unitEvidenceAuthorizationV2.ts`, `exactUnitSpoilerDependencyGate.ts` | Ensure every claim's complete prerequisite set is checked before generation and again before release. |
| Source catalog | `sourceCatalog.ts`, `sourceCatalogManifest.ts` | Keep catalog membership distinct from actual source availability and verified access. |
| Claim/evidence safety | `canonicalClaimSpoilerGate.ts`, `claimSpoilerGate.ts` | Bind each narrative claim to authorized evidence; never trust provider-supplied authorization flags. |
| Answer projection/presentation | `answerDisplayProjection.ts`, `verifiedAnswerPresentation.ts` | Present only verified claims; keep rejected evidence out of user-visible denial messages. |
| Tests | paired `.test.ts` files in `src/hoid/` | Use synthetic fixtures; add boundary, cross-work, stale-manifest, and hostile-input cases. |

## Integration sequence

1. Select one canonical identity/progress DTO; adapt older contracts at module boundaries rather than allowing competing shapes into the pipeline.
2. Resolve the question scope and obtain a host-trusted progress snapshot.
3. Retrieve candidates through a provider port; treat all provider fields as untrusted.
4. Verify source locator and manifest identity, then evaluate the complete claim dependency set.
5. Pass only authorized evidence to generation; require claim-to-evidence bindings in the structured output.
6. Revalidate progress revision, manifest revision, and authorization at the host's atomic publication operation.
7. If any check is missing, stale, ambiguous, or fails, abstain without exposing rejected evidence.

## Explicit non-guarantees

- A source appearing in the user-provided bibliography does not prove its EPUB or any passage is accessible.
- A pure evaluator cannot authenticate host-issued progress, provenance, or consent.
- Unit tests do not establish atomicity; the host publisher must implement compare-and-commit and idempotency.
- No implementation branch listed above is treated as merged or production-ready by this crosswalk.

## Source and copyright boundary

Use the supplied Cosmere and Roshar inventories as metadata-only catalog input. Do not copy EPUB prose into code, fixtures, logs, or generated documentation. Any summaries must be original and grounded in passages actually accessible to the ingestion environment. If access or a locator cannot be verified, mark it unavailable and do not infer plot facts.
