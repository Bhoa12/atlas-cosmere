# Source verification evidence immutability

The source lifecycle is a trust boundary. Evidence supplied to a transition must not remain aliased to caller-owned objects, and a later transition must not be able to rewrite evidence from an earlier stage.

## Invariants

- Each state has an exact allow-list of cumulative evidence fields.
- Evidence values are primitives only; object references and nested mutable values are rejected.
- Evidence is copied into a null-prototype, frozen record.
- New transitions may add fields but cannot replace earlier evidence.
- Public candidates remain catalogue-only and cannot enter private ingestion states.
- State transitions advance exactly one stage.
- A manifest proves document structure only; it does not authorize narrative retrieval or spoiler exposure.

## Validation

Run:

`node --test src/hoid/catalog/sourceVerificationContract.test.cjs`

This change hardens the source-verification contract only. It does not claim that private EPUB bytes were accessed, parsed, or indexed.
