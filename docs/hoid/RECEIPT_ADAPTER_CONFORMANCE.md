# Publication receipt adapter conformance

This checklist defines the trust boundary between a storage adapter and
`classifyPublicationReceipt`. It is intentionally provider-neutral.

## Required adapter behavior

1. Obtain the receipt from the authoritative publication store, not from caller
   input, a cache with weaker consistency, or a model-generated value.
2. Authenticate the receipt using the store's native integrity mechanism before
   passing it to the classifier. The classifier performs shape/binding checks; it
   does not establish provenance.
3. Bind every receipt to the exact invocation ID, idempotency key, answer
   digest, progress revision, and authorization revision. Do not normalize,
   coerce, or substitute missing values.
4. Return `not_committed` only when the adapter can prove that no write for this
   attempt committed. A timeout, lost response, unavailable store, or ambiguous
   transaction result must be `unknown`.
5. Make reconciliation read-only. It must not create a new publication as a
   side effect.
6. Preserve idempotency across retries: the same key and same immutable binding
   must resolve to the same publication outcome. Reuse of a key with a different
   digest or revision is a conflict, never an overwrite.
7. Perform progress-revision and authorization-revision comparison in the same
   atomic operation as publication. A preflight read alone is insufficient.
8. Treat cancellation as cooperative. Once a commit may have started, determine
   the authoritative outcome; do not infer non-commit from an aborted client
   request.

## Conformance scenarios

An adapter is not conformant until executable tests demonstrate:

- Confirmed commit returns an authenticated `committed` receipt with stable ID.
- Proven rejection returns `not_committed` and a reason.
- Timeout before outcome is known returns `unknown`, never retryable.
- Reconciliation after a lost acknowledgement discovers the original outcome.
- Same idempotency key and identical binding never creates a duplicate.
- Same idempotency key with changed digest, progress, or authorization conflicts.
- A stale progress or authorization revision cannot commit.
- Cancellation racing with commit returns the store's actual outcome.
- Tampered, unauthenticated, malformed, or mismatched receipts are rejected.
- Reconciliation performs no write and is safe to repeat.

## Release gate

Keep the adapter disabled in production until all scenarios run against the
chosen persistence implementation, including its real transaction/isolation
semantics. Unit tests of the pure classifier alone do not satisfy this gate.

No narrative text or private EPUB content belongs in these tests. Use synthetic
IDs, digests, revisions, and outcomes only.
