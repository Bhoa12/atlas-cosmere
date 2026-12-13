# Hoid reading-context core

## Purpose

This module builds a metadata-only, multi-work authorization context before any
retrieval or model-provider call. It is provider-neutral and fails closed.

## Trust boundaries

- `authenticatedReaderId` MUST come from server-side authentication middleware.
- `verifyReceipt` MUST validate a server-issued, cryptographically authenticated
  progress receipt, including reader, work, edition, manifest revision and progress revision.
- `verifyEvidence` MUST validate evidence provenance and integrity against a trusted registry.
- Neither verifier may be implemented by asking the generation model whether access is allowed.
- This module does not implement cryptography, persistence, EPUB parsing or semantic spoiler detection.

## Authorization rules

1. Every work has its own progress receipt.
2. Reader identity, work ID, edition ID and manifest revision must match exactly.
3. Evidence ranges must be valid and end at or before that work's completed chapter.
4. Duplicate work progress and duplicate evidence IDs are rejected.
5. Every receipt and every evidence record must verify successfully.
6. Any malformed input, verifier rejection or verifier outage blocks the entire context.
7. The result contains identifiers and chapter metadata only; it never returns source text or receipts.

## Integration order

Authenticate reader -> load per-work progress -> resolve candidate evidence metadata ->
call `createReadingContextService().build()` -> retrieve only the authorized evidence IDs ->
generate with a provider adapter -> independently verify claims and spoiler scope -> publish.

Do not pass raw EPUB text or unfiltered retrieval results to a model provider. A later
publication gate must revalidate progress revisions to close the race between retrieval
and response delivery.

## Tests

Run:

```bash
node --test src/hoid/core/readingContext.test.cjs
```

The tests use synthetic IDs and records. They do not assert that private EPUB sources
have been ingested or inspected.
