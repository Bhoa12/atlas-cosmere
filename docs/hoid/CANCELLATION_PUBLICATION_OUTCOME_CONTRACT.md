# Cancellation and publication outcome contract

## Purpose

The answer pipeline supports cooperative cancellation, but cancellation and publication can race. The host publisher is the authority for whether an answer became visible. The pipeline must not infer commit status from an AbortSignal.

## Publisher result contract

The adapter must return exactly one classified outcome:

- `committed`: publication is durably visible and includes a stable publication identifier.
- `not_committed`: the adapter guarantees no answer became visible.
- `unknown`: the adapter cannot determine whether the commit took effect.

The adapter must not map transport timeout, lost acknowledgement, or cancellation during commit to `not_committed` unless it can prove that no commit occurred.

## Required invariants

1. Cancellation observed before entering publication means the publisher is not called.
2. Once publication starts, the publisher owns commit/abort resolution; AbortSignal is advisory and cannot revoke a committed transaction.
3. A `committed` outcome is reported as published even if cancellation raced with the commit.
4. `not_committed` is reported as unpublished.
5. `unknown` is never reported as published or safely retryable. Return an indeterminate outcome with the idempotency key and require reconciliation.
6. Retrying an indeterminate operation must reuse the same idempotency key; it must not create a second visible answer.
7. Every commit compares the authoritative progress revision and authorization token in the same transaction that makes the answer visible.
8. The publication record contains the invocation ID, progress revision, authorization-policy revision, and answer digest—not source passages.

## Synthetic acceptance cases

- Abort before publish: publisher call count remains zero.
- Abort immediately after publisher entry, publisher returns committed: pipeline reports committed.
- Publisher returns not_committed: no visible result is reported.
- Publisher times out with unknown status: pipeline returns indeterminate, never `published: true`.
- Retry after unknown with same idempotency key: adapter returns the original outcome and creates no duplicate.
- Progress revision changes before commit: publisher rejects atomically.
- Authorization-policy revision changes before commit: publisher rejects atomically.
- A successful commit followed by a lost response is reconciled by idempotency key.
- No source text appears in publication metadata or logs.

## Scope and limitations

This document specifies a host-adapter contract; it does not implement a transactional store or prove that any current publisher satisfies it. Tests must use synthetic identifiers and must not include EPUB passages or plot-derived fixtures. A UI-only append operation is insufficient unless it can provide equivalent atomic compare-and-publish semantics.
