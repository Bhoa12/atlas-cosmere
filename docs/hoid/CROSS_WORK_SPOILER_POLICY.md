# Cross-work spoiler policy

## Purpose

This policy defines a conservative authorization rule for answers that may draw on more than one Cosmere work. It is a design contract, not a claim that spoiler detection is already implemented.

## Inputs

A release decision must receive:

- The reader's explicit progress for each work they have opted into.
- A versioned, edition-specific boundary map for each work.
- Evidence records carrying a work ID, edition ID, verified source locator, and inclusive reading interval.
- The claims and evidence links proposed for the answer.
- The user's current spoiler preference (default: strict).

Missing, stale, ambiguous, or unverified inputs fail closed.

## Authorization rules

1. **Same-work evidence:** every evidence interval must be wholly at or before the reader's verified boundary for that exact work and edition.
2. **Cross-work evidence:** authorization is evaluated independently for every cited work. Progress in one series or book never implies progress in another.
3. **Unknown ordering:** if no trusted cross-work ordering exists, do not infer chronology. Require explicit user opt-in for the named work, or omit the evidence.
4. **Future-work material:** evidence beyond any opted-in boundary is prohibited even if it is relevant, widely known, or required to explain a theory.
5. **Mixed evidence:** if a claim depends on both authorized and unauthorized evidence, suppress the claim rather than paraphrasing around the blocked evidence.
6. **Recommendations:** recommendation descriptions must be checked as claims too; titles alone may be shown only when the user requests spoiler-safe discovery and the title itself is not flagged as revealing.
7. **Ambiguity:** when a boundary, source locator, or spoiler scope cannot be resolved, ask no question in an automated path; return a spoiler-safe abstention.

## Decision vocabulary

- `allow`: every evidence item and claim passes all required checks.
- `deny_spoiler`: at least one item exceeds an authorized boundary or uses a non-opted-in work.
- `deny_unverified`: source, edition, ordering, or locator cannot be verified.
- `abstain`: the system cannot safely determine whether the answer is spoiler-free.

A denial must not include the blocked fact or explain it in a way that itself reveals the spoiler.

## Required tests before implementation is considered conformant

- Progress in Mistborn does not authorize later Stormlight evidence.
- A reader's progress in a later book does not authorize an earlier book's unverified edition map.
- A claim with one allowed and one disallowed evidence item is denied.
- An unknown cross-work chronology fails closed.
- Updating progress after retrieval invalidates the prior authorization decision.
- Denial messages contain no blocked claim text or source excerpt.

## Source and copyright handling

The private EPUB catalogue is source metadata only until a file and passage are actually accessible and verified. Store bibliographic metadata, structural locators, and original summaries; do not copy or upload full protected text. Never claim to have consulted an inaccessible passage.
