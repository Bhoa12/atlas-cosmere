# Explicit cross-work spoiler authorization

This module is a fail-closed metadata gate, not a spoiler classifier or factual
verifier. It deliberately does not infer chronology or relationships between
Cosmere works.

## Contract

- Reader progress must be confirmed and enumerate completed work IDs.
- Every evidence ID must have an explicit entry in the active policy.
- The evidence's declared prerequisite set must exactly match the policy entry.
- Every prerequisite must be present in the reader's confirmed completed set.
- Evidence and policy revisions must match.

Unknown entries, malformed inputs, stale policy, and scope disagreement deny
authorization. The returned missing IDs are work identifiers only; do not turn
them into spoiler-bearing prose.

## Catalog integration

Use stable internal work IDs mapped to the user's verified bibliography.
Keep catalog metadata separate from private EPUB payloads. Do not populate
prerequisite edges from guesses: each edge requires a reviewed, documented
basis. Until then, omit the policy entry and abstain.

## Limits

This gate does not establish that an evidence item is true, semantically
supported, correctly located, or safe in its wording. Those remain separate
retrieval, provenance, claim-validation, and output-review responsibilities.

## Tests

Run with Node's built-in test runner:

`node --test tests/hoid/crossWorkSpoilerPolicy.test.mjs`

No EPUB text is required by these tests.
