# Publication outcome policy

`publicationOutcomePolicy.mjs` is a provider-neutral, pure policy helper for interpreting a host publication attempt.

## Outcomes

- `committed`: publication is confirmed.
- `not_committed`: publication did not occur; a caller may start a fresh attempt only after revalidating its inputs.
- `unknown`: do not retry blindly. Reconcile using the same idempotency key and host-owned durable state.

Cancellation is not proof of rollback. If cancellation races with a publication attempt, a confirmed commit wins; a confirmed non-commit means cancellation wins; an unknown result requires reconciliation.

## Boundary and limitations

This module does not implement a database transaction, compare-and-swap, durable idempotency, or UI atomicity. Those guarantees must be provided and tested by the host adapter. It must not be used to infer source authenticity, factual support, or spoiler safety. No EPUB content or narrative fixtures are included.
