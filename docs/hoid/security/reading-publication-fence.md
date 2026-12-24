# Reading-state and authorization publication fence

## Purpose

Prevent a generated answer from being published against a reading or authorization context that changed while retrieval or generation was in progress.

## Captured contract

Capture an immutable fence immediately after loading the authoritative server state and before retrieving narrative evidence. The fence binds:

- reader identity;
- work/book and edition identity;
- edition manifest digest;
- monotonic progress revision and chapter ordinal;
- spoiler/authorization policy revision;
- source-catalogue revision;
- digest of the exact authorized evidence set supplied to generation.

The evidence-set digest must be computed server-side over stable evidence identifiers and their immutable provenance metadata. It must not contain or expose copyrighted passage text.

## Final publication check

Immediately before publication, reload the authoritative values and call `checkPublicationFence(captured, current)`. Publish only when `allowed === true`. Any changed field rejects publication with a stable code and no narrative content.

## Fail-closed behavior

Malformed, missing, accessor-backed, or changed snapshots are rejected. The model provider must never receive authority to set or advance the reading fence.

## Production transaction boundary

This module is a pure consistency primitive. It does not authenticate a reader, prove that progress was honestly recorded, authorize evidence, verify claim semantics, or provide a database transaction. Production integration must:

1. obtain both snapshots from trusted server-side persistence;
2. update progress, policy and catalogue revisions monotonically;
3. compute the evidence-set digest from the exact authorized evidence IDs;
4. perform the final comparison and answer insertion in one database transaction or compare-and-swap;
5. discard generated output on any failed check.

This prevents a response generated under an obsolete spoiler policy or stale evidence set from being published even when the chapter position itself has not changed.
