# Immutable pipeline artifacts

The canonical request was already snapshotted and deep-frozen, but stage outputs
were shared as mutable object graphs. A stage could therefore alter context,
evidence, or claims after another stage had inspected them.

The pipeline now snapshots and recursively freezes each data boundary before
passing it downstream:

- resolved context (including the progress revision and allowed-work scope);
- retrieved evidence;
- authorized evidence;
- generated draft and claims;
- the final claim/evidence bundle.

Only JSON-shaped plain records, dense arrays, and JSON primitives are accepted
at these boundaries. Unsupported values fail closed rather than being passed
through. The adapter contract must therefore normalize provider-specific values
before returning them.

This is an integrity control, not a proof of factual entailment, spoiler safety,
source availability, or atomic publication. The semantic validator and publisher
remain responsible for those independent guarantees. The publisher must still
compare the authoritative progress revision atomically at commit time.
