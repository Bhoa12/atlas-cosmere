# Publication receipt classifier

`classifyPublicationReceipt(attempt, receipt)` is a pure, provider-neutral
classifier for the reconciliation contract. It compares the receipt's binding
fields to the exact publication attempt and returns one of:

- `committed`: a matching receipt includes a stable receipt ID.
- `not_committed`: a matching authoritative rejection includes a reason. A
  retry may be considered, but must reuse the same idempotency key and pass
  through fresh authorization/progress checks.
- `unknown`: outcome remains unresolved; do not retry as a new publication
  and do not tell the user the answer was published.
- `conflict`: the receipt belongs to a different attempt or revision.
- `invalid`: the contract is malformed or incomplete.

## Trust boundary

This function **does not authenticate a receipt** and does not perform I/O.
The storage adapter must retrieve and authenticate an authoritative receipt
before passing it here. A caller-supplied object is not proof of publication.
The classifier also does not implement transactional compare-and-publish,
fencing, durable idempotency, or progress authorization.

## Binding requirements

Every receipt must match the attempt's invocation ID, idempotency key, answer
digest, progress revision, and authorization revision. Any mismatch fails
closed. Receipt statuses outside the defined vocabulary are rejected.

## Tests

Run with Node's built-in test runner:

```sh
node --test src/hoid/core/classifyPublicationReceipt.test.mjs
```

Tests use synthetic metadata only; no narrative text or private EPUB content.
