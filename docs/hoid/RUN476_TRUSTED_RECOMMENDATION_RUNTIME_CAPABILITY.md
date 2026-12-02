# Run 476 — trusted recommendation runtime capability

## Purpose

Close the runtime-identity gap documented in Run 475. The recommendation bridge must not accept an arbitrary object merely because it implements `renderApprovedClaimById`.

## Changes

- `HoidEvidenceRuntime` instances created by the validated static factory are marked in a module-private `WeakSet`.
- Runtime instances are frozen after construction so callers cannot shadow the local claim-rendering method after branding.
- `createHoidApprovedRecommendationRenderer(runtime)` mints an immutable, process-local capability only for a factory-created runtime instance.
- The capability captures the local, selector-free `renderApprovedClaimById` method.
- `isHoidApprovedRecommendationRenderer` recognizes only the exact capability object minted by that factory; serialized copies and structurally equivalent provider objects are rejected.
- `renderHoidInvestigationRecommendations` now requires that capability before invoking the renderer.
- Adds a production composition root that accepts no caller-supplied runtime, provider, or renderer; it creates a capability only from the code-owned editorial and recommendation-assignment registries.
- Bridge and rationale tests use actual `HoidEvidenceRuntime` instances with synthetic, attested claims instead of hand-written renderer fakes.
- A composition regression verifies that production recommendations remain unavailable while either editorial registry is empty.
- Adversarial tests verify that structural renderers and throwing accessors are rejected without invocation.

## Trust boundaries and limitations

- The capability proves process-local identity of a real `HoidEvidenceRuntime` instance. It is not a digital signature, reviewer authentication mechanism, or proof that arbitrary caller-supplied runtime configuration is the production registry.
- Production composition must continue to construct the runtime from code-reviewed editorial registries and approved source metadata. Reviewer IDs and digests detect drift but do not authenticate a human reviewer.
- The recommendation assignment registry and the approved editorial knowledge registry remain empty. The production composition root therefore returns `production-registry-incomplete`; no production recommendation is activated by this change.
- The model/provider remains a selector only; it cannot implement the recommendation renderer or author recommendation prose.
- Every claim is still revalidated by the local runtime against edition-bound evidence and the completed-through progress projection.
- A cursor on chapter N authorizes only completed chapters through N-1; chapter one open means zero completed chapters.
- Cross-work recommendations require evidence from every selected work.
- Tests use synthetic original summaries and already-registered metadata/digests only. This run does not extract, copy, or upload EPUB/XHTML text.

## Validation

The dedicated workflow runs:

- `evidenceRuntime.test.ts`
- `approvedClaimIntegrity.test.ts`
- investigation coverage and prioritization regressions
- recommendation bridge and rationale regressions
- strict TypeScript for the affected runtime, contracts, and tests
- production composition regression (must abstain while registries are empty)
- `git diff --check`

The run is considered validated only when Actions completes successfully on the final branch HEAD.

## Isolation

- Branch: `feat/hoid-ia-core-run476`
- Base: `feat/hoid-ia-core-run475`
- Starting commit: `d9ab0221814c6ec965f803a7d22c5bdeecc61969`
- No merge, auto-merge, or writes to `main` or earlier branches.
