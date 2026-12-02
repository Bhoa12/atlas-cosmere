# Hoid IA Run 497 — Canonical coordinate resolution and snapshot consistency

## Scope

This decision refines Run 496 into an implementation boundary. It does not change runtime behavior. All examples and tests must use synthetic metadata; no EPUB text or narrative claims belong here.

## Trusted manifest resolver

Only the trusted reader adapter may resolve a public reading locator into a canonical coordinate. The resolver accepts an exact tuple of `workId`, `editionId`, and `manifestRevision`, plus a `positionId`. It returns either one manifest-owned ordinal or a typed failure:

- `resolved`: exactly one matching position exists;
- `unknown-position`: no match;
- `ambiguous-position`: duplicate position identity;
- `scope-mismatch`: work, edition, or revision differs;
- `invalid-manifest`: malformed manifest or duplicate canonical IDs.

Never accept an ordinal supplied by a model, UI payload, citation string, or imported progress object. The ordinal is derived from the verified manifest only.

## Comparison API contract

The eventual comparator must take two resolved coordinates, not raw DTOs. It returns `same-or-before`, `after`, or `incomparable`. It may return an ordered result only when all scope fields match exactly. `incomparable` is a denial, not a request to fall back to chapter labels or spine order.

A comparator must not coerce strings to numbers, normalize identifiers, infer missing revisions, or treat a missing ordinal as zero. Ordinals must be non-negative safe integers and unique within the manifest.

## Coherent authorization snapshot

Authorization must consume one immutable host snapshot containing:
- trusted reader progress and its monotonic revision;
- the exact manifest identity and revision;
- the editorial record revision;
- the source-availability/provenance revision;
- the spoiler-policy revision.

The host must acquire or validate these values as a coherent snapshot. If any component changes during resolution or rendering, discard the decision and recompute. Do not independently read mutable services and combine values from different moments.

The output should bind the decision to the snapshot revisions. HoidScreen must revalidate that binding immediately before displaying claim-bearing content. A stale decision is denied; it is not refreshed using provider-supplied values.

## Failure semantics

Malformed input, thrown resolver errors, duplicate IDs, stale snapshots, and any unresolved coordinate yield no authorized claim IDs. Errors must not include source passages or user reading history in logs. A caller may receive a stable machine-readable reason, but not raw manifest contents.

## Synthetic acceptance tests

1. Same exact scope: earlier/equal coordinate compares as `same-or-before`.
2. Same exact scope: later coordinate compares as `after`.
3. Any work, edition, or manifest revision mismatch returns `incomparable`.
4. Missing/duplicate position IDs fail resolution.
5. Unsafe integer, negative ordinal, or duplicate ordinal invalidates the manifest.
6. Model/UI-supplied ordinal is ignored; manifest-derived ordinal wins.
7. Resolver exception denies authorization.
8. Progress revision changes between snapshot capture and render invalidate the decision.
9. Editorial, availability, or policy revision changes invalidate the decision.
10. No fallback to chapter labels, spine indices, display names, or guessed mappings.
11. Cross-work claim dependencies are evaluated separately; one incomparable dependency blocks dependent claims.
12. Error/telemetry output contains identifiers and reason codes only, never passage text.

## Integration sequence

1. Implement typed manifest and resolved-coordinate contracts.
2. Implement manifest validation and resolver with synthetic fixtures.
3. Implement scoped comparator.
4. Integrate comparator into the claim gate without removing its current fail-closed validation.
5. Add coherent snapshot binding and render-time freshness validation.
6. Keep recommendation navigation disabled until tests and CI pass.

## Status

Design refinement only. No runtime code, tests, EPUB access, or production authorization changes are claimed in this run.
