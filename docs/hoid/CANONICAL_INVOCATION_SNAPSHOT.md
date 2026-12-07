# Canonical invocation snapshot

The canonical snapshot module provides `snapshotCanonicalData(value)` for freezing one JSON-shaped value and `createInvocationSnapshot({ request, progress })` for a complete request/progress pair.

## Contract
- Request must carry a nonblank `requestId`; progress must carry a nonblank `revision`.
- Data is recursively detached and frozen before asynchronous pipeline work.
- Accepted values are JSON-shaped primitives, dense arrays, and plain objects. Cycles, accessors, symbols, exotic prototypes, undefined/functions/bigints, and non-finite numbers are rejected.
- Snapshot preserves the exact request ID and progress revision for downstream binding.

## Pipeline integration
`createHoidAnswerPipeline` now snapshots the request before its first `await` and snapshots confirmed progress before retrieval. Ports receive only these detached immutable values. Invalid canonical data fails closed through the pipeline's abstention path.

This does not establish source provenance, spoiler authorization, factual entailment, or atomic UI publication; those gates remain separate.

## Validation
Focused tests:
- `node --test tests/hoid/createInvocationSnapshot.test.mjs`
- `node --test tests/hoid/answerPipeline.test.mjs`

Execution status for this change: not run in this environment.
