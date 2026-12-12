# Hoid conversation vertical slice

This module is a provider-neutral orchestration seam, not a production-ready
spoiler detector or database publisher.

## Order of operations

1. Validate the request envelope and per-work reading context.
2. Retrieve evidence already filtered by the caller's authorization policy.
3. Generate a draft through an injected model adapter.
4. Evaluate the complete draft against evidence and reading context.
5. Publish only after explicit approval.

Any missing evidence, malformed result, thrown adapter error, rejected review,
or unconfirmed publication produces an abstention. Draft text is never returned
on an abstention.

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
  atomically compare the current progress revision with
  `progressRevision` and commit the answer in the same transaction.

## Explicit limitations

The kernel cannot independently prove that retrieval is authorized, that the
reviewer is semantically correct, or that publication is transactional. Those
are adapter obligations and require integration tests against real persistence.
The current tests use deterministic fakes and do not claim production safety.

No EPUB text, excerpts, credentials, or provider SDK dependencies belong in
this module. Private EPUBs remain external; only verified metadata, reading
structure and original evidence-backed summaries may be indexed.
