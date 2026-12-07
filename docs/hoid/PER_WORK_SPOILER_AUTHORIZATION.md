# Hoid: per-work spoiler authorization

This boundary is deliberately conservative. Evidence is eligible only when its
work identifier has an explicit progress entry and its chapter ordinal is no
greater than that entry's confirmed limit.

## Required invariants

- `workId` identifies a specific work/edition structure; ordinals are not
  comparable across works or editions.
- Missing, duplicated, malformed, or ambiguous progress fails closed.
- Evidence without a valid work identifier or non-negative integer chapter is
  rejected.
- This is a structural gate, not semantic spoiler detection. A chapter can
  contain forward-looking material; such material needs finer-grained verified
  boundaries before it can be safely released.
- Cross-work explanations require independently authorized progress for every
  source work. Publication order and model knowledge are not authorization.
- The module accepts metadata only and never reads EPUBs or handles prose.

## Integration requirement

Run this gate on retrieved evidence before constructing the provider request.
Do not allow a provider adapter to bypass it. Revalidate the progress revision
at publication time to close the time-of-check/time-of-use window. Chapter
ordinals must be generated from verified edition structure, not guessed.
