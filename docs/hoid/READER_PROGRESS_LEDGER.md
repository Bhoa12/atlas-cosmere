# Hoid reader progress ledger

This module stores a minimal, edition-scoped reading frontier. It contains no book text.

## Contract

A progress record is bound to `workId` and `editionId`. Chapter ordinals are supplied only by a verified reading manifest; they must never be inferred by a language model. Every accepted event increments a monotonically increasing revision.

Events use optimistic concurrency through `expectedRevision`. A stale event is rejected rather than silently overwriting newer reader activity. Explicit rewind events lower the completed frontier, which immediately narrows the evidence range available to spoiler policy.

## Safety properties

- Progress for one work or edition cannot authorize another.
- Chapter ordinals must be within the verified manifest's chapter count.
- A rewind is a security-relevant change, not merely a UI preference.
- A concurrent update causes a revision conflict; callers must reload and re-evaluate.
- Invalid records and malformed events fail closed.
- The module is storage- and provider-neutral. Persistence adapters must use atomic compare-and-swap on revision.

## Limits

This is a domain transition function, not a database implementation. It does not authenticate the reader, verify a manifest signature, persist data, or decide cross-work reading order. Those responsibilities belong to separate adapters and policies. A chapter completion frontier also cannot by itself detect semantic spoilers; evidence authorization and final answer review remain mandatory.

## Tests

Run with Node.js:

```bash
node --test src/hoid/progress/progressLedger.test.cjs
```
