# Hoid evidence scope policy

This module is a conservative domain policy for deciding whether a retrieved evidence
locator is inside the reader's authorized scope. It is provider-independent and contains
no EPUB parser, model call, persistence layer, or copyrighted narrative text.

## Contract

- `progress.workId` and `progress.editionId` identify the exact work and edition.
- `completedOrdinal` is the zero-based position from a verified edition manifest.
  It is not a chapter number inferred from a title, page count, or publication order.
- `revision` is a non-empty progress revision token for downstream stale-response checks.
- Each evidence item carries its own work, edition, and manifest ordinal.
- A different work/edition is denied unless an explicit grant names that exact pair
  and supplies a maximum permitted ordinal.

## Fail-closed behavior

Missing identifiers, malformed ordinals, unknown editions, future positions, and
cross-work evidence without a grant are rejected. The caller must pass only metadata
that has already been normalized by a trusted manifest/evidence adapter.

This policy is necessary but not sufficient for spoiler safety. It does not detect
semantic or indirect spoilers, establish factual support, parse EPUB navigation,
or make publication atomic. A production release path must re-check the progress
revision inside a transactional compare-and-swap operation immediately before release.

## Local test

```bash
node --test src/hoid/policy/evidenceScopePolicy.test.cjs
```

Tests use synthetic identifiers only. No private EPUB bytes or narrative passages belong
in this repository.
