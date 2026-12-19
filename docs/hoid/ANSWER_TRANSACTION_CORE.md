# Hoid answer transaction core

## Purpose

This module defines a provider-neutral orchestration boundary for one Hoid answer. It is intentionally content-agnostic: no Cosmere passages, summaries, EPUB data, or embeddings are stored here.

## Trust boundaries

1. `loadReaderContext(sessionToken)` authenticates the session and loads reader identity, work, edition and progress from trusted storage. Never derive these fields from the client request.
2. `retrieveEvidence({ question, readerContext })` returns candidates, not authorized context.
3. `authorizeEvidence({ evidence, readerContext })` must independently authorize every candidate against the chapter-level and cross-work spoiler policy. Only literal booleans are accepted.
4. `provider.generate(...)` is an untrusted, replaceable adapter. It receives only the immutable reader snapshot and individually authorized evidence.
5. `validateAnswer(...)` verifies claims and citations and returns the final answer envelope.
6. `getProgressRevision(readerId)` reads the authoritative progress revision immediately before publication.

## Transaction invariant

The answer is returned only when all evidence is authorized, the answer validator returns at least one citation, and the authoritative progress revision still equals the revision captured at the start. Any missing dependency, malformed state, ambiguous authorization, empty evidence set, validation failure, or concurrent progress update fails closed.

This module does not persist or publish to an external channel. The caller must treat the returned envelope as the only publishable result and should persist it atomically with the associated revision if conversation storage is added.

## Provider contract

A provider adapter implements:

```js
async generate({ question, readerContext, evidence }) {
  // Return an opaque draft for the answer validator.
}
```

No provider-specific SDK, model identifier, API key, or network call belongs in this module.

## Limitations

- This is an orchestration core, not a deployed backend.
- Authentication, trusted repositories, evidence retrieval, spoiler policy, provider adapters and semantic validation are injected dependencies and must be implemented server-side.
- The module cannot prove that a dependency implementation is trustworthy; production wiring requires integration tests and security review.
- The final revision check is an optimistic concurrency guard. A production database should provide a transaction or compare-and-swap around final persistence to close the remaining check/write race.
- Citation presence is checked here; semantic claim-to-source entailment belongs to the injected validator.

## Test

```sh
node --test src/hoid/runtime/answer-transaction.test.mjs
```

No copyrighted source text is included.
