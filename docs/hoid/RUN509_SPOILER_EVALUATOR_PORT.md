# Hoid IA — host-owned spoiler evaluator port (Run 509)

## Purpose

Define the narrow, provider-neutral boundary for implementing the Run 508 decision matrix. This is a port contract, not an evaluator implementation.

## Port

The host supplies a fully validated immutable snapshot. The evaluator is a pure function:

`evaluateSpoilerScope(snapshot, candidateEvidence) -> decision`

The decision is a closed union:

- `permit`: every evidence locator is within the allowed scope.
- `reject`: at least one well-formed locator exceeds the scope.
- `abstain`: the snapshot or any locator is incomplete, stale, ambiguous, or inconsistent.

The result must carry only a stable reason code and the snapshot revision; it must not carry rejected locators, chapter names, future-section counts, or source text.

## Snapshot requirements

The host must validate before calling the port:

- canonical work ID and edition ID;
- manifest/navigation revision and ordered section IDs;
- last *completed* section ordinal;
- explicit policy mode;
- optional user-authorized range, bound to the same work, edition, and manifest revision;
- policy revision.

No display chapter labels, inferred cross-edition mappings, provider output, or mutable references are accepted as authority.

## Decision semantics

1. For each evidence locator, require exact work, edition, and manifest-revision equality with the snapshot.
2. Resolve its section ID only through the validated canonical manifest.
3. In `strict-progress`, require ordinal <= completed ordinal.
4. In `user-authorized-range`, require ordinal <= completed ordinal and within the explicit range; the range never widens progress.
5. In `spoiler-free-general`, allow metadata-only candidates; plot-bearing evidence must pass the same completed-progress ceiling.
6. Any inconsistent locator yields `abstain`; any valid but out-of-scope locator yields `reject`. Never silently drop evidence.
7. For multi-work candidates, require a separately validated snapshot per work. Any non-permit blocks the whole candidate.

## Purity and failure behavior

The evaluator must not access storage, network, clocks, model providers, or mutable global state. Freshness is not established here: the release host must revalidate snapshot/policy revisions atomically at publication. Exceptions, malformed runtime values, and unknown enum values map to `abstain`.

## Required tests before implementation is accepted

Convert every Run 508 synthetic case into executable tests, plus:
- empty candidate and duplicate evidence IDs;
- same section ID under a different manifest revision;
- malformed/unknown policy mode;
- accessor/proxy-shaped runtime input;
- deterministic result for identical frozen inputs;
- no rejected locator or prose in public decision serialization.

## Status

Contract only. No evaluator, source access, EPUB content, or narrative fixtures are added. This document does not claim that Run 508 cases have been executed.