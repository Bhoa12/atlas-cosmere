# Book-local progress evaluator

`evaluateBookProgress` is a small, provider-independent policy function for checking
whether an evidence coordinate is at or before a reader's completed position.

## Contract

- Progress and evidence must identify the same work, edition, and manifest revision.
- Section ordinals are zero-based, edition-specific, and must be assigned by a trusted
  canonical manifest; this function does not establish that trust.
- Only completed sections are allowed. A section after `completedThrough` is blocked.
- Missing or malformed progress fails closed.
- Progress in one work never authorizes evidence in another work.
- This function does not prove source retrieval, factual support, or publication freshness.

The host must run this check alongside source-provenance validation and the final
publication-time freshness check. A decision from this function is not a reusable
publication lease.

## Required tests before integration

Use synthetic coordinates, not EPUB text:

1. Same work/edition/revision at the completed boundary -> allowed.
2. Same work with a later section -> `not-yet-completed`.
3. Different work -> `work-not-in-progress`.
4. Different edition -> `edition-mismatch`.
5. Different manifest revision -> `manifest-mismatch`.
6. Missing progress, negative/fractional/non-finite ordinals, or empty IDs -> rejected.
7. A completed position in work A must not authorize work B.

The repository currently has no test runner configured in `package.json`; these cases
must be wired into the project's chosen test setup before claiming automated validation.
