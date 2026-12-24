# Reading-state publication fence

## Purpose

Prevent a generated answer from being published against a reading state that changed while retrieval or generation was in progress.

## Contract

Capture an immutable fence immediately after loading the authoritative reader state and before retrieving narrative evidence. The fence binds:

- reader identity;
- work/book identity;
- edition identity;
- edition manifest digest;
- monotonic progress revision;
- chapter ordinal in that manifest.

Immediately before publication, reload the authoritative state from the persistence layer and call `checkPublicationFence(captured, current)`. Publish only when `allowed === true`.

## Fail-closed behavior

Malformed, missing, accessor-backed, or changed snapshots are rejected. The result contains only a stable error code and never echoes narrative text.

## Important boundaries

This module is a pure consistency primitive. It does not authenticate a reader, prove that progress was honestly recorded, authorize evidence, verify claim semantics, or provide a database transaction. Production integration must:

1. obtain both snapshots from trusted server-side persistence;
2. use a monotonic revision updated transactionally with progress;
3. perform the final check and answer insertion in one database transaction (or compare-and-swap);
4. rerun evidence authorization against the same edition manifest and progress frontier;
5. discard generated output on any failed check.

The model provider must never receive authority to set or advance the reading fence.
