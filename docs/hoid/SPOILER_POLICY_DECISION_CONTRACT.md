# Hoid: spoiler policy decision contract

## Purpose

Define the provider-neutral boundary for deciding whether a candidate answer may be released under a reader's declared progress. This contract does not itself detect semantic spoilers or establish source truth.

## Inputs

A decision request MUST carry:
- a request identifier and immutable reader-progress snapshot;
- the work and edition identifiers for every evidence item;
- a verified reading-map version and stable boundary ordinal for each item;
- evidence identifiers and provenance status;
- candidate claims linked to the evidence identifiers they use;
- an explicit spoiler-scope result from a separately configured detector.

The contract MUST NOT infer reading order from publication dates, series order, chapter titles, or cross-work chronology unless an authoritative, versioned mapping explicitly supplies that relationship.

## Decision states

- `allow`: every required check returned a positive, current, verifiable result.
- `deny_spoiler`: at least one item exceeds the authorized boundary or the spoiler detector flags it.
- `deny_unverified`: provenance, edition, map, or boundary cannot be verified.
- `abstain`: a required check is unavailable, indeterminate, stale, or malformed.

Only `allow` may proceed to release. All other states are non-releasable.

## Fail-closed requirements

1. Missing, unknown, stale, contradictory, or malformed policy inputs MUST NOT be treated as permission.
2. An evidence item spanning multiple reading boundaries is authorized only if its entire span is within the reader's boundary.
3. A claim linked to any disallowed evidence is disallowed; allowed evidence does not cancel disallowed evidence.
4. Progress changes invalidate the decision. Recheck the snapshot revision immediately before release.
5. The decision output MUST contain only a stable reason code and safe metadata; it MUST NOT quote or describe blocked content.
6. The policy layer MUST be deterministic and provider-independent. Model-based detectors are advisory inputs, never the sole authority for source provenance or progress.
7. No source text is required in decision logs. Store identifiers, versions, outcomes, and minimal diagnostics only.

## Required reason codes

`SPOILER_BOUNDARY_EXCEEDED`, `SPOILER_DETECTED`, `PROVENANCE_UNVERIFIED`, `READING_MAP_UNKNOWN`, `PROGRESS_STALE`, `POLICY_INPUT_INVALID`, `DETECTOR_INDETERMINATE`.

## Conformance cases

- Same-work evidence wholly before the boundary: eligible for subsequent checks.
- Evidence ending after the boundary: deny.
- Cross-work evidence without explicit progress authorization: abstain or deny; never infer permission.
- Mixed permitted and forbidden evidence for one claim: deny.
- Unknown edition or map version: deny as unverified.
- Detector timeout or indeterminate result: abstain.
- Progress revision changes between generation and release: abstain and regenerate/revalidate.
- Blocked response diagnostics contain no blocked facts.

## Scope and limitations

This contract specifies orchestration behavior. It does not implement a semantic spoiler detector, authenticate EPUBs, verify that a claim is entailed by evidence, or provide transactional persistence. Those are separate adapters and checks and MUST be represented as explicit dependencies.
