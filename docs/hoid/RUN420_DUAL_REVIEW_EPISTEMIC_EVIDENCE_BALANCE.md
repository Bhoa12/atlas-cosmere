# Hoid IA Run 420 — dual-review epistemic evidence balance

## Objective

Provide an editorial staging contract for assessing whether each already-approved exact-unit evidence item supports, challenges, or only contextualizes a claim. This is intended to make later explanations more intellectually honest without allowing a provider to decide what counts as evidence.

## Contract

- The input claim must pass `validateHoidExactApprovedClaimAttestation` against its exact evidence records and edition-bound policies.
- Exactly two additional reviewer submissions are required. Their reviewer IDs must be distinct from each other and from the original claim approver.
- Both submissions must bind to the exact approved `claimSha256` and `evidenceSha256`.
- Each reviewer must classify every evidence ID exactly once as `supports`, `challenges`, or `context`.
- Each role requires a short, original editorial rationale. Rationales are internal review material and are not copied into the projection.
- A reviewer must explicitly state whether a counterevidence search was completed.
- Reviewers must agree on every evidence role before aggregate counts are projected. Any disagreement produces `disputed` and withholds aggregate counts.
- If either counterevidence search is marked incomplete, the result is `incomplete`; it cannot be described as a completed balance.
- The projection contains only counts, a bounded caveat, epistemic kind and an integrity digest. It does not expose claim prose, evidence IDs, reviewer rationales, chapter locators or source payloads.

## Epistemic constraints

- Evidence roles are editorial relevance judgements, not automatic truth scores.
- A consensus of supporting indicators does not confirm a theory. The result retains the claim's existing epistemic kind and explicitly says that a theory remains unconfirmed.
- Zero challenging indicators means only that the reviewers recorded none in the examined set after marking their search complete. It does not prove that no counterexample exists elsewhere.
- Disagreement is surfaced as disputed rather than averaged or silently resolved.
- The digest detects changes to the canonical review payload but is not a digital signature.

## Security and spoiler boundaries

- Exact-unit claim integrity and edition/source digests are revalidated before the review is assessed.
- The module has no provider adapter and performs no provider egress.
- It does not change progress, book scope, exact-unit authorization, first-safe-appearance, unlock policy, spoiler dependencies or reader-visible answer envelopes.
- The module is staging-only: it does not promote a claim, approve a theory, or make an answer production-ready.
- Reviewer IDs are distinct labels, not authenticated identities. Production use requires host-authenticated reviewer identities and persisted signed review receipts; this module deliberately does not pretend to provide either.
- No EPUB body, XHTML, quoted passage, private locator, or source text is added. Test fixtures are synthetic and use only exact-unit metadata already present in the repository.

## Validation

The dedicated workflow runs:
- `epistemicEvidenceBalanceReview.test.ts`
- `exactUnitEvidenceRuntime.test.ts`
- epistemic presentation and envelope regressions
- strict TypeScript for the new contract and tests
- `git diff --check` against the Run 419 base

A passing workflow validates this staging contract only; it does not constitute editorial approval of any Cosmere claim.
