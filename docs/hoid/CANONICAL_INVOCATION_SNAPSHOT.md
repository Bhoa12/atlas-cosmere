# Canonical invocation snapshot

`createInvocationSnapshot({ request, progress })` is the provider-neutral boundary for capturing an answer invocation.

## Contract
- Request must carry a nonblank `requestId`; progress must carry a nonblank `revision`.
- Both are copied recursively into detached, frozen data.
- Accepted values are JSON-shaped primitives, dense arrays, and plain objects. Cycles, accessors, symbols, exotic prototypes, undefined/functions/bigints, and non-finite numbers are rejected.
- The snapshot records the exact request ID and progress revision for downstream binding.

## Integration requirement
Create the snapshot at the start of the pipeline and pass only its `request` and `progress` to retrieval, generation, authorization, and publication checks. Do not silently fall back to mutable caller objects. This helper does not establish source provenance, spoiler authorization, factual entailment, or atomic UI publication; those gates remain separate.

## Validation
Focused test: `node --test tests/hoid/createInvocationSnapshot.test.mjs`.
