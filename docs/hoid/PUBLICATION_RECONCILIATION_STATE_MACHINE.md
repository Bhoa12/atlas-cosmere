# Publication reconciliation state machine

This document turns the cancellation/publication outcome contract into a host-adapter
reconciliation protocol. It contains no source passages or narrative facts.

## Identity tuple

Every publish attempt is bound to an immutable tuple:

- `invocationId`: unique for the user request;
- `idempotencyKey`: stable across retries of that same logical publication;
- `requestDigest`: digest of the canonical answer bundle and its claim/evidence references;
- `progressRevision`: exact confirmed reader-progress revision used for authorization;
- `authorizationRevision`: revision of the spoiler/source policy used for authorization.

The host must derive or verify these values from trusted state. A caller-supplied digest is not proof of content identity. A retry must not change any tuple member; a changed answer or progress requires a new invocation and fresh authorization.

## State transitions

```text
prepared
  ├─ atomic compare-and-publish confirms exact tuple ─> committed
  ├─ authoritative store proves no write occurred ────> not_committed
  └─ timeout / lost acknowledgement / adapter fault ─> unknown

unknown
  ├─ lookup by idempotencyKey finds matching tuple ──> committed
  ├─ authoritative lookup proves absent and fenced ──> not_committed
  └─ lookup unavailable or tuple mismatch ────────────> remain unknown
```

Only `committed` permits reporting success. `not_committed` permits retry only with
the same idempotency key and tuple, and only if the host can guarantee that an older
attempt cannot later commit (fencing). `unknown` must not be retried as a fresh
publication, and must not be reported as either success or failure.

## Required adapter behavior

1. Compare invocation, progress revision, authorization revision, and idempotency key
   in the same transaction that makes the answer visible.
2. Persist the idempotency key and request digest with the commit record.
3. Return a committed receipt containing those exact identifiers, or a definitive
   not-committed result. If it cannot prove either, return unknown.
4. Provide a read-after-write reconciliation operation keyed by idempotency key.
5. Reject a receipt whose identifiers or digest differ from the attempted tuple.
6. Fence stale workers so a timed-out attempt cannot commit after reconciliation has
   declared it absent.
7. Keep user-visible delivery separate from internal commit: delivery retries must
   not create a second logical answer.

## Acceptance tests (synthetic)

- Lost acknowledgement after durable commit resolves to committed through lookup.
- Timeout before transaction, with authoritative absence and fencing, resolves to
  not_committed.
- Unavailable reconciliation remains unknown and does not trigger a new key.
- Receipt with wrong request digest, progress revision, or authorization revision is
  rejected as protocol error and treated as unknown, not success.
- Repeating the same key and tuple returns the original receipt without duplicate
  visibility.
- Same key with a different digest is rejected.
- A stale worker cannot commit after a newer fenced attempt.
- Progress advances between preparation and transaction: compare-and-publish rejects.
- Cancellation after commit does not downgrade committed to cancelled.
- Cancellation before transaction prevents preparation from entering commit.
- Delivery failure after commit can be retried without republishing.
- No transition from unknown to not_committed is allowed without authoritative,
  fenced evidence of absence.

## Non-goals and trust boundaries

This protocol does not authenticate the progress store, source adapter, edition map,
or semantic verifier. It does not prove that an answer is factually supported or
spoiler-safe. Those checks must succeed before preparation, and the final transaction
must bind their revisions. Tests must use synthetic identifiers and content only.
