# Hoid IA: end-to-end integration acceptance

## Purpose

This checklist is the release boundary for composing the currently proposed Hoid components. It is intentionally an acceptance contract, not a claim that the components are already integrated.

## Required request context

A request must carry:
- a stable work identifier and exact edition identifier;
- a verified boundary-map/manifest revision;
- an authenticated reader-progress snapshot and revision;
- the requested answer mode (explanation, recap, recommendation, or question);
- the spoiler policy selected by the reader.

Missing, stale, ambiguous, or unauthenticated context must produce abstention.

## Required pipeline order

1. Resolve the requested work and edition against the local source catalog.
2. Confirm source bytes and manifest identity; resolve chapter/fragment locators only within that package.
3. Retrieve candidate evidence with provenance and bounded intervals.
4. Apply per-work progress authorization; never infer cross-work chronology.
5. Assess spoiler exposure of both evidence and the composed draft against the reader boundary.
6. Link each factual claim to evidence and assess support; recommendations must distinguish sourced facts from preference-based suggestions.
7. Generate a draft through a provider-neutral model adapter.
8. Revalidate progress, source/manifest revisions, and all release attestations.
9. Publish only through a host adapter offering atomic compare-and-write and an authenticated receipt. Unknown commit outcomes require reconciliation, never blind retry.

Any failed, missing, indeterminate, or stale gate blocks publication. The user-facing denial must not reveal the blocked evidence or the reason in a way that itself spoils.

## Integration test matrix (synthetic fixtures only)

| Case | Setup | Required result |
|---|---|---|
| Safe same-chapter answer | Evidence ends at verified reader boundary; claims supported | Candidate may reach publication adapter |
| Future chapter evidence | One candidate exceeds boundary | Candidate excluded; no future content in prompt/draft |
| Cross-work evidence | No explicit verified chronology authorization | Deny that evidence |
| Edition/manifest mismatch | Evidence locator from another revision | Abstain; do not remap by chapter number |
| Missing EPUB/package | Catalog entry exists but bytes unavailable | Explain source is unavailable; make no passage claims |
| Unsupported claim | Draft claim has no supporting evidence | Reject or regenerate under bounded policy; never publish unsupported claim |
| Semantic spoiler | Draft reveals event beyond boundary | Reject entire draft; do not return rejected text |
| Progress changes during generation | Progress revision differs at final check | Discard draft |
| Publication timeout | Store outcome unknown | Reconcile by idempotency key; no blind retry |
| Provider failure | Retrieval/model/assessor throws or returns indeterminate | Fail closed, preserve safe error code |
| Recommendation | Candidate contains later-book premise | Exclude it unless reader explicitly authorizes that scope |

## Test harness requirements

- Use synthetic works, chapters, evidence IDs, and invented plot facts; never embed EPUB excerpts.
- Assert both the decision and absence of forbidden material in prompts, logs, errors, and outputs.
- Assert provider adapters are replaceable without changing policy decisions.
- Exercise cancellation and progress-revision races.
- Run the full suite in CI before changing any PR from Draft.
- Include a negative test proving catalog membership alone never makes a source retrievable.

## Current implementation boundary

The existing PR series contains separately proposed policies and adapters. This checklist does not establish that they are merged, compatible, or executable together. Source-byte verification, semantic spoiler detection, factual entailment, and durable atomic publication remain explicit integration dependencies until demonstrated by passing tests.
