# Hoid answer pipeline: port failure handling

This hardening layer treats injected ports as failure boundaries. Any thrown
exception or rejected promise aborts the pipeline and returns an abstention;
provider or infrastructure error text is not forwarded to the user.

The publication adapter is required to be synchronous. A thenable return is
rejected and is never awaited. Adapters must not schedule a deferred UI update:
the freshness read and actual state publication must occur in the same
synchronous turn. The orchestrator cannot undo side effects from a violating
async adapter, so this is also an integration contract that must be tested at
the UI boundary.

Cancellation is checked after every awaited stage and between evidence gates.
The orchestrator does not claim that a provider stops computation; it ensures
that a late result is not passed to publication.

Run focused tests:
`node --test tests/hoid/answerPipeline.test.mjs`

Tests use synthetic metadata only. This module does not establish source
authenticity, semantic entailment, spoiler-policy correctness, or UI atomicity.
