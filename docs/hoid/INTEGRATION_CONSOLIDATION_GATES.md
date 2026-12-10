# Hoid integration consolidation gates

## Purpose

This document is the integration decision record for the current Hoid proposal set. It prevents the project from treating a collection of open draft pull requests as one working application.

## Repository facts observed for this review

- The inspected `main` commit is `0bc019f1f98906f24aac7ebc3a9f658e42022f94`.
- The proposals listed below are open draft pull requests, not code already present on `main`.
- A branch existing on GitHub is not proof that its code has been tested together with another branch.
- The private EPUB files were not available to this repository operation. Their inventory remains declared metadata only.

Relevant current proposals:
- #547 declared private source registry.
- #548 hardening of private source catalog validation.
- #549 structural EPUB reading manifest.
- #550 provider-neutral EPUB inspection boundary.
- #551 evidence gate for reader progress.
- #552 answer orchestration.
- #553 edition-scoped progress ledger.
- #554 progress ledger with chapter-boundary rules.
- #555 spoiler-scope authorization.
- #556 explicit per-work reading scopes.
- #557 release-decision receipt.
- #558 reference answer integration slice.
- #559 declared bibliography catalog.
- #560 dependency-free test harness and CI workflow.

These numbers are an inventory, not an instruction to merge the PRs in numerical order.

## Integration strategy

Create one integration branch from a freshly inspected `main` and bring in only the smallest coherent set of implementations. Prefer cherry-picking or porting reviewed files over merging many independent branches wholesale. Before each addition, compare its public contract and tests with the already selected implementation.

### Gate 0 — baseline and provenance

1. Record the exact `main` SHA used for the integration branch.
2. Record each selected PR head SHA and its changed paths.
3. Reject branches whose base is another unmerged feature branch unless that dependency is deliberately included and documented.
4. Keep EPUB bytes, extracted prose, full chapter text, and provider credentials out of Git.

### Gate 1 — source structure

Select one canonical source registry, one EPUB package-inspection boundary, and one reading-manifest contract.

Required invariants:
- A source in state `declared` is not treated as mounted, inspected, or retrievable.
- Package metadata and navigation are distinct from chapter-body access.
- Archive paths, package references, external URLs, duplicate identifiers, and resource limits are validated.
- Every locator is bound to an exact work, edition, and manifest revision.

### Gate 2 — reader state and authorization

Select one canonical progress ledger and one evidence authorization policy. Do not retain duplicate implementations merely because they have different PR numbers.

Required invariants:
- Progress is keyed by exact work and edition.
- Updates use revision compare-and-swap semantics.
- Rewind immediately reduces the authorized reading frontier.
- Unknown progress, stale manifests, unverified locators, and future positions deny access.
- Bibliographic relationships never grant cross-work permission.
- Cross-work access requires a separately reviewed, explicit grant for the exact target work and edition.

### Gate 3 — answer path

Select one canonical answer envelope and one orchestration path. Integrate the release receipt only if its schema is identical to the orchestrator's output contract or a documented adapter performs a lossless conversion.

Required invariants:
- The generator receives only evidence already authorized for this request.
- Every factual claim references evidence IDs from that authorized set.
- Structural checks do not claim to prove semantic truth or detect every indirect spoiler.
- Independent spoiler review must explicitly approve; missing, uncertain, timed-out, or malformed assessments deny publication.
- Provider errors, cancellation, empty evidence, stale progress, and publication failures fail closed.
- The final release boundary revalidates progress atomically (transaction/CAS), not merely with a read followed by an unguarded render.

### Gate 4 — provider and UI boundary

The domain pipeline must depend on ports, not a vendor SDK or React Native UI module. Provider adapters must not own progress, spoiler policy, evidence authorization, or publication decisions. Secrets must remain server-side or in an approved secure boundary; never ship provider credentials in the client bundle.

The UI must render only a validated release object. Any legacy lore fallback or direct provider-response path must be shown to obey the same authorization gates before it can remain enabled.

### Gate 5 — reproducible verification

Run the repository's actual test command and the Hoid suite on the integration branch. CI must report:
- deterministic test discovery with zero-test failure;
- unit tests for every selected contract;
- cross-module integration tests;
- adversarial tests for stale revisions, wrong editions, cross-work leakage, malformed objects, cancellation, and indirect spoiler-review uncertainty;
- typecheck and application build where applicable.

A green smoke test alone is not evidence that the full pipeline is safe.

## Required end-to-end acceptance scenario

Use synthetic works, editions, chapter IDs, evidence IDs, and narrative-free claim fixtures:

1. Reader progress is confirmed at chapter N for work A / edition E.
2. Retrieval returns one authorized item at or before N, one item after N, and one item from work B.
3. Authorization admits only the first item unless a separate explicit grant for B exists.
4. The provider receives only admitted evidence.
5. The answer envelope binds every claim to admitted evidence.
6. The independent reviewer denies an indirect-future-spoiler fixture and the response is not released.
7. A second run with a clear review is released only if the atomic progress revision still matches.
8. A concurrent rewind between review and release causes publication to fail.

No actual Cosmere plot facts are needed for this test.

## Bibliography and private-source boundary

The declared catalog includes the 17 titles listed for `cosmere.epub`, plus five Roshar main novels whose individual titles remain unresolved in the available metadata, and the named Roshar companion works `Danzante del Filo` and `Esquirla del amanecer`.

Do not infer chapter counts, reading order, cross-work prerequisites, plot summaries, or source availability from this declaration. Those require inspection of the user's actual files and a separately reviewed bibliographic dependency map. Store only metadata, structural locators, hashes, and original evidence-backed summaries; never commit full copyrighted text.

## Definition of done

Hoid is not considered integrated or production-ready until all five gates pass on one branch, the end-to-end acceptance scenario passes in CI, the application uses the same gated release path, and the private EPUB ingestion has been verified without committing protected content.
