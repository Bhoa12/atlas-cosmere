# Hoid answer pipeline boundary

This module composes security ports without binding Hoid to a model vendor,
retrieval engine, EPUB parser, database, or UI.

## Required order

1. Require a stable request ID and resolve a confirmed reader checkpoint.
2. Capture the exact progress revision before retrieval and generation.
3. Retrieve candidate evidence.
4. Apply same-work/edition/manifest/progress authorization and explicit
   cross-work spoiler authorization to each candidate.
5. Generate only from the surviving evidence.
6. Validate the answer envelope and its evidence identifiers.
7. Require the answer to match both the invocation request ID and captured
   progress revision.
8. Re-read active request/progress context and compare it with the captured
   values immediately before publication.
9. Publish synchronously.

Missing ports, denied evidence, invalid answers, cancellation, stale context,
or dependency exceptions prevent publication. Exceptions become a generic
fail-closed abstention; details should be logged only by a privacy-reviewed
adapter, without source text or secrets.

## Publisher contract

The publisher must be synchronous and perform the actual state update in the
call. A thenable return is rejected. This check is a defensive contract check,
not a rollback mechanism: adapters must not begin asynchronous side effects.
Freshness check and publication must remain adjacent in the same synchronous
turn.

## Limits

The module does not itself prove source authenticity, semantic entailment,
spoiler-policy correctness, or atomic UI rendering. Injected authorization
ports must fail closed. Tests use synthetic identifiers and contain no
narrative material.

Run focused tests with:
`node --test tests/hoid/answerPipeline.test.mjs`
