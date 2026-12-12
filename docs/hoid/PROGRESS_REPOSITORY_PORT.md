# Hoid progress repository port

## Purpose

This module defines the trust boundary between a reader's progress record and
the spoiler authorization pipeline. It is provider- and database-neutral.

## Contract

An envelope contains a signed `payload`. The payload binds the reader ID,
monotonic revision, issue timestamp, and per-work progress. Each work entry
binds a work ID to an edition, a chapter-manifest revision, and the last
completed chapter.

The injected `verifyEnvelope` function must verify a cryptographic signature
over a canonical representation of the complete payload (including all fields
and ordering rules). The test suite uses a deterministic stub; it is not a
production cryptographic implementation.

## Storage port

Adapters implement:

- `get(readerId)`: return the stored envelope or null.
- `compareAndSwap(readerId, expectedRevision, nextEnvelope)`: atomically
  replace the envelope only if the stored revision equals expectedRevision.

The compare-and-swap operation must be atomic in the backing database. A
read-then-write sequence in application memory is not sufficient for multiple
server instances.

## Safety properties

- Missing progress is represented explicitly as null, never as a demo default.
- Invalid, unsigned, stale, malformed, or mismatched records fail closed.
- Revisions advance exactly by one.
- Duplicate work IDs are rejected.
- Returned snapshots are defensive immutable copies.
- This module does not decide which chapter a claim requires; the separate
  disclosure-frontier policy remains responsible for that decision.

## Integration sequence

1. Authenticate the reader on the server.
2. Read and verify the authoritative envelope.
3. Pass the verified snapshot to the disclosure-frontier policy.
4. Generate a candidate answer using only authorized evidence.
5. Re-read the progress revision immediately before publication.
6. Discard/re-evaluate if the revision changed.

## Test

Run with Node.js:

```sh
node --test src/hoid/progress/progressRepository.test.cjs
```

The repository contains no Cosmere source text. Tests use synthetic work IDs.
