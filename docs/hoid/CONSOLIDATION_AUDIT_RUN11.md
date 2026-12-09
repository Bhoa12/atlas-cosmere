# Hoid IA — consolidation audit (Run 11)

## Purpose

This note prevents isolated feature branches from being mistaken for an integrated, releasable system. It records a narrow audit of repository metadata observed during this run; it is not a code-level review or a claim that the listed changes are present on `main`.

## Confirmed repository observations

- The repository default branch is `main`.
- The repository has numerous parallel Hoid branches and draft PRs.
- Draft PR #473 describes a provider-neutral answer pipeline (progress resolution, retrieval, same-/cross-work authorization, generation, envelope validation, freshness and publication). Its own description says injected ports remain responsible for source verification, spoiler policy and semantic support.
- Draft PR #479 describes a claim-support gate, while explicitly stating that the gate does not establish entailment itself.
- Draft PR #466 describes an answer envelope validator and explicitly separates structural validation from semantic support and spoiler authorization.
- These PRs are separate proposals; their descriptions do not establish that they are merged, mutually compatible, or wired together.

## Integration invariant

A release candidate must demonstrate one reachable path, not merely a collection of individually described gates:

1. Resolve an authoritative reading position scoped to work, edition and manifest revision.
2. Retrieve evidence with verifiable source identity and exact locators.
3. Authorize every evidence item against the reader's current progress and cross-work policy.
4. Bind each generated claim to evidence IDs and verify factual support independently of structural schema validation.
5. Revalidate progress and authorization at the publication boundary; fail closed on stale state, cancellation, uncertainty or dependency failure.
6. Keep provider-specific clients behind ports; no provider response can grant source trust or spoiler permission.

## Acceptance checklist for consolidation

- [ ] Select one base branch and record its exact commit.
- [ ] Reconcile overlapping contracts and normalize decision types before cherry-picking or merging.
- [ ] Add a single end-to-end synthetic test proving ordering and denial behavior across the composed path.
- [ ] Add adversarial tests for stale progress, empty evidence, mixed-work evidence, malformed claims, thrown ports and publication uncertainty.
- [ ] Run focused tests and strict type checking on the exact candidate HEAD; report results with links to the run.
- [ ] Verify the candidate contains no EPUB/XHTML text or source-derived plot fixtures.
- [ ] Keep all work in a dedicated branch and leave `main` unchanged until explicit review.

## Source and privacy boundary

The user-provided bibliography remains a metadata-only catalog. This audit does not assert that any private EPUB is mounted, parsed, or consulted. No narrative text, summaries, chapter content, or plot-derived test fixtures are included.

## Current conclusion

The highest-value next step is consolidation and integration testing—not another standalone gate. Until the checklist is satisfied, Hoid should be treated as a set of prototypes/contracts rather than a verified end-to-end spoiler-safe assistant.
