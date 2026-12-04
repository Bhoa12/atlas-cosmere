# Hoid IA — pure spoiler evaluator (Run 510)

## Implementation
Adds `src/hoid/core/evaluateSpoilerScope.ts`, a provider-neutral pure evaluator for one work/edition snapshot. It validates own data properties, canonical section ordering, policy mode, range binding, and evidence coordinates. It emits only a closed decision and stable reason code; no locator, chapter label, passage, or future-section count is returned.

## Semantics
- `strict-progress`: evidence ordinal must not exceed the last completed ordinal.
- `user-authorized-range`: evidence must be both completed and inside the range bound to the same work, edition, and manifest revision; the range cannot extend progress.
- `spoiler-free-general`: host-classified metadata-only candidates may pass without plot evidence; plot evidence still obeys completed progress.
- Unknown or duplicate evidence, mismatched scope, malformed objects, and runtime traps fail closed.
- Multi-work answers must be split into independently evaluated per-work candidates; the caller must block the whole answer unless every decision permits.

## Boundaries and limitations
This evaluator trusts the host to supply a validated, authoritative snapshot and to classify metadata-only content. It does not prove source provenance, claim support, or snapshot freshness, and it does not publish. The release host must revalidate revisions atomically at publication.

## Validation status
Implementation added; automated tests and TypeScript compilation have not been run. No EPUB passages, plot fixtures, or private source data are included.