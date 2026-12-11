# Hoid conversation vertical slice

This module is a provider-neutral orchestration seam, not a production-ready
spoiler detector or database publisher.

## Order of operations

1. Take a bounded, deeply frozen JSON snapshot of the caller-owned request.
2. Validate the snapshot and its per-work reading context.
3. Retrieve evidence already filtered by the caller's authorization policy.
4. Snapshot the retrieval result before using it.
5. Generate a draft through an injected model adapter.
6. Snapshot the model result and evaluate the complete draft.
7. Publish only after explicit approval and an atomic progress-revision check.

Every adapter receives a new bounded snapshot. The kernel rejects proxies,
accessors, symbols, sparse arrays, custom prototypes, cycles, non-JSON values,
and inputs exceeding configured depth, node or string limits. Adapter results
are snapshotted before the next stage. A draft is never returned on abstention.

## Adapter contracts

- `retrieve({ requestId, question, readingContext })` returns
  `{ evidence: [...] }`. It must enforce work, edition, manifest and chapter
  authorization before returning evidence.
- `generate({ requestId, question, evidence })` returns `{ answer }`.
  Provider-specific SDK objects must remain inside the adapter.
- `evaluate({ requestId, answer, evidence, readingContext })` returns
  `{ approved: true | false }`. Production evaluation must validate claim
  coverage, provenance, cross-work dependencies and indirect spoilers.
- `publish({ requestId, answer, evidence, progressRevision })` returns
  `{ published: true, publicationId }`. Production implementation must
  atomically compare the current progress revision with `progressRevision`
  and commit the answer in the same transaction.

## Explicit limitations

Snapshots protect the in-process adapter boundary; they do not authenticate
retrieval, prove semantic entailment, detect all indirect spoilers, or make
publication transactional. Those remain adapter obligations and require
integration tests against real persistence. Current tests use deterministic
fakes and do not claim production safety.

No EPUB text, excerpts, credentials, or provider SDK dependencies belong in
this module. Private EPUBs remain external; only verified metadata, reading
structure and original evidence-backed summaries may be indexed.
