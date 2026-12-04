# Hoid IA — spoiler policy contract

Status: design contract; not yet wired to runtime code.

## Purpose

Define one provider-neutral policy input for explanations, summaries, recommendations, and cross-book answers. This contract supplements (and does not replace) evidence provenance, claim support, or atomic publication checks.

## Canonical scope

A reading scope is an explicit tuple:

- `workId`: stable catalogue identifier, not a display title.
- `editionId`: exact source edition.
- `manifestRevision`: immutable revision defining ordered reading units.
- `completedThrough`: last completed unit identifier, or null for no progress.
- `scopeRevision`: monotonically changing revision of the reader's saved progress.

A unit identifier is meaningful only within its work, edition, and manifest revision. Never compare chapter ordinals across works or editions. Unknown, ambiguous, or stale coordinates deny authorization.

## Policy modes

- `strict-progress` (default): permit only evidence mapped wholly to completed units.
- `user-authorized-range`: permit an explicitly selected range, but only after validating it against the same manifest and recording the user's affirmative selection.
- `spoiler-free-general`: allow general, non-plot-specific guidance; factual claims about story events still require evidence and scope checks.

There is no implicit “series-wide completed” flag. A multi-work answer must carry a separate validated scope for every cited work. Missing scope for any work blocks that work's claims and any synthesis depending on them.

## Decision contract

The policy evaluator receives structured claims, evidence references, canonical coordinates, and a snapshot of scopes. It returns a decision plus stable reason codes; it does not generate prose or retrieve source text.

Decision is deny-by-default when:
- claim/evidence binding is missing;
- evidence is not verified or not retrieved;
- work, edition, or manifest revisions differ;
- evidence extends beyond the authorized range;
- a cross-work dependency has no scope;
- progress/policy revision changed before publication.

Reason codes must not contain source text, private paths, or reading history. Suggested codes: `SCOPE_MISSING`, `COORDINATE_UNKNOWN`, `MANIFEST_MISMATCH`, `EVIDENCE_UNVERIFIED`, `BEYOND_PROGRESS`, `DEPENDENCY_DENIED`, `AUTHORIZATION_STALE`.

## Response classes

- Explanation: each plot-bearing assertion is independently bound to evidence.
- Summary: every included event is checked; omission is not a substitute for checking.
- Recommendation: may use non-spoiler metadata (genre, length, publication order) without plot evidence; plot-based rationale requires the same checks as an explanation.
- Cross-book synthesis: authorize each dependency separately; do not infer permission from the most advanced book.

## Required invariants

1. Provider output is untrusted data and cannot set policy decisions, scope revisions, or evidence verification flags.
2. The policy evaluator is deterministic for the same canonical inputs.
3. Authorization is bound to the exact claim/evidence set and scope revisions.
4. Publication revalidates the binding atomically against current progress and policy.
5. On rejection, return a safe clarification/limitation response; never fill gaps from model memory while implying source verification.

## Acceptance tests

1. Null progress permits no plot-bearing evidence.
2. Evidence at the completed boundary is allowed; the next unit is denied.
3. A coordinate from another work is denied even if its ordinal is lower.
4. Edition or manifest revision mismatch is denied.
5. Cross-book synthesis fails if one dependency lacks scope.
6. Metadata-only recommendation succeeds without plot claims.
7. Plot-based recommendation is denied when its rationale exceeds progress.
8. Changing scope revision after evaluation invalidates publication.
9. Provider-supplied “verified” flags do not bypass host verification.
10. Denial reason codes contain no source text or personal progress details.

## Source handling

The supplied EPUB catalogue is bibliographic input only. This contract does not claim that any passage is currently accessible. Store source metadata and original, evidence-backed summaries only; do not persist or upload full copyrighted text.
