# Hoid IA — spoiler policy evaluation matrix (Run 508)

## Purpose

This document turns the spoiler-policy contract into a deterministic acceptance matrix for a future host-owned evaluator. It does not grant narrative authority and does not replace provenance validation, claim support, or atomic publication.

## Inputs to the decision

The evaluator must receive a validated, immutable snapshot containing:
- a reader progress cursor scoped to one canonical work and edition;
- the exact manifest/navigation revision used to interpret that cursor;
- an explicit policy mode and, only where applicable, a user-authorized range;
- candidate evidence locators already validated against the source manifest.

Missing, stale, ambiguous, or cross-edition inputs produce abstention. The evaluator must not infer chapter equivalence across editions.

## Decision matrix

| Mode | Evidence scope | Required result |
|---|---|---|
| strict-progress | Sections at or before the reader's confirmed cursor for the same work and edition | Permit only if every evidence locator is within scope; otherwise reject the whole candidate |
| user-authorized-range | Sections within both the confirmed progress and the explicitly authorized range | Permit only if both bounds hold; authorization never silently expands to another work |
| spoiler-free-general | No plot-bearing evidence beyond the confirmed cursor | Permit metadata-only guidance; reject plot claims or unsupported explanations |

For all modes, an unknown section order, unknown cursor, manifest mismatch, invalid range, missing evidence, or stale policy revision yields abstention. A candidate containing several works is evaluated independently per work; one failed work blocks the whole candidate unless the response is explicitly re-authored without that work and re-evaluated.

## Required invariants

1. Compare canonical section ordinals, never display chapter labels or raw strings.
2. Scope every cursor and evidence locator by work ID, edition ID, and manifest revision.
3. Treat the cursor as the last *completed* section, not the currently opened section.
4. An explicit range is a ceiling, not a replacement for the reader's progress.
5. No provider, retriever, ranker, or UI component may modify the decision.
6. Re-evaluate against the same snapshot used for generation, then require freshness/atomic publication at release.
7. Do not expose rejected evidence, hidden chapter titles, or future-section counts in user-facing errors or telemetry.

## Synthetic acceptance cases

- Exact cursor section is permitted in strict-progress.
- Immediately following section is rejected.
- Cursor from another work or edition abstains.
- Manifest revision mismatch abstains.
- Range extending beyond progress is intersected with progress, never widened.
- Range for a different work is rejected.
- Missing/ambiguous section ordinal abstains.
- A multi-work candidate with one unauthorized evidence item is rejected as a whole.
- Spoiler-free-general accepts metadata-only recommendation but rejects a plot justification beyond progress.
- Progress/policy revision change before release invalidates the candidate.

## Implementation boundary and validation status

This is an acceptance specification only. No evaluator, source adapter, private EPUB access, protected prose, or plot-derived fixture is added by this document. The cases above must become executable synthetic tests before an evaluator is considered ready. Publication must still use the host's atomic freshness check.
