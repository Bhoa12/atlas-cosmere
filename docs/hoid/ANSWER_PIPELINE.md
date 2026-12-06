# Hoid answer pipeline boundary

This module composes security ports without binding Hoid to a model vendor,
retrieval engine, EPUB parser, database, or UI.

## Required order

1. Resolve a confirmed reader checkpoint; otherwise abstain.
2. Retrieve candidate evidence.
3. Apply same-work/edition/manifest/progress authorization and explicit
   cross-work spoiler authorization to each candidate.
4. Generate only from the surviving evidence.
5. Validate the answer envelope and its evidence identifiers.
6. Re-read active request/progress context and compare it with the answer.
7. Publish synchronously only if the final context still matches.

Any missing port, denied evidence, invalid answer, cancellation, or stale
context prevents publication. A real integration must adapt existing gates to
these ports; this orchestrator does not replace them.

## Limits

The module does not itself prove source authenticity, semantic entailment,
spoiler-policy correctness, or atomic UI rendering. The injected authorization
ports must fail closed. The final synchronous `publish` adapter must perform
the actual state update without awaiting or scheduling a later render. Tests
use synthetic identifiers and contain no narrative material.

Run focused tests with:
`node --test tests/hoid/answerPipeline.test.mjs`
