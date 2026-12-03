# Hoid IA — claim/evidence binding boundary

## Purpose

Provider output is untrusted. A generated claim must not become displayable merely because a provider names an evidence ID. This pure runtime boundary keeps a claim only when every evidence dependency is present in the host-approved ID set.

## Contract

- Each claim has a non-empty unique `claimId`, non-empty text, and a non-empty `evidenceIds` list.
- Evidence IDs must be unique within the claim and all belong to the approved set.
- Malformed claims are rejected individually; accepted claims are copied and frozen.
- Property access uses own data descriptors; accessors are not invoked.
- Sparse arrays, extra/symbolic keys, duplicate claim IDs, and reflection failures fail closed.
- The module has no provider, EPUB, or storage dependency.

## Integration requirement

Call this after parsing provider output and before any response is returned. The existing transaction's `verify` port must still establish semantic support and spoiler eligibility; this helper checks dependency binding only and does not prove truth or authorize spoilers.

The host must also perform an atomic freshness check at the actual publication/render boundary. A prior `isCurrent` check followed by a later render is not sufficient against a race. Until that host-side atomic publication contract is implemented, this helper is not a complete end-to-end spoiler guarantee.

## Validation

Vitest cases cover approved and unknown dependencies, empty/duplicate dependencies, duplicate claim IDs, accessors, sparse arrays, and malformed candidate containers. Tests have been added but have not been run in this environment.
