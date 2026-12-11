# Model Provider Port

## Purpose

This contract isolates Hoid's orchestration from any model vendor. The application depends on
`createModelProviderPort({ generate })`, not on a vendor SDK or vendor-specific response type.

## Request

A request contains a correlation ID, policy version, ordered role/content messages, output
format, and a bounded output-token limit. Unknown fields are rejected. In particular, there is
no raw EPUB or passage field: callers must provide only approved prompts, metadata, and
original summaries that have already passed source and reading authorization.

## Result

Provider results are normalized to text, finish reason, optional token counts, and an optional
non-sensitive model label. Vendor payloads, headers, credentials, and raw SDK objects must not
escape the adapter. Exceptions are converted to a stable failure code and their messages are
not returned to callers.

## Security boundary

This port is transport/model isolation, not a spoiler gate. A model response is untrusted draft
material. It must still be converted into claim/evidence records, checked against the reader's
per-work progress, reviewed for semantic and cross-work spoilers, bound to the exact review
receipt, and published only through the transactional release boundary.

The adapter must honor cancellation and must never log prompts containing private source
material. Provider credentials belong in the host secret store, never in requests or repository
files.

## Validation

Run:

```bash
node --test src/hoid/core/modelProviderPort.test.cjs
```

The tests use synthetic prompts and fake adapters. They do not prove compatibility with a
specific vendor or production availability.
