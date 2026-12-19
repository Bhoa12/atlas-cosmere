# External source policy engine

This module authorizes *metadata references* to external sources. It does not ingest,
embed, summarize, or return source text. It is provider-neutral and intentionally
fails closed.

## Required trusted inputs

- Source: stable ID, provenance URL and publication date, human-reviewed status,
  quarantine flag, and an explicit spoiler scope.
- Reader state: authenticated identity context, monotonic revision, and server-owned
  completed-through positions keyed by canonical work IDs.

Never accept reader progress or consent directly from an untrusted client payload.

## Scope rules

- `chapter`: allow only when the trusted completed-through position reaches
  `requiredChapter`.
- `work`: allow only when the trusted position reaches
  `requiredCompletedThrough` (default 0; production catalog should set an explicit
  completion boundary).
- `global_cosmere`: require both explicit global-spoiler consent and a server-derived
  assertion that every work in the active catalog is complete.
- Unknown, incomplete, unreviewed, or quarantined sources are denied.

## Integration contract

Call this policy before retrieval content is passed to any model. The returned
`readerRevision` must be bound to the answer transaction and rechecked atomically
at publication. This module is not a substitute for signed authorization receipts,
database transactions, source-claim verification, or human review.

## Data handling

Persist metadata and original, evidence-backed notes only. Do not copy or upload
copyrighted EPUB passages, full transcripts, or embeddings derived from quarantined
material. Private EPUB bytes were not available during this implementation; no
claims about their contents beyond the user-provided catalogue are made.

## Tests

Run with Node.js 22:

```sh
node --test packages/hoid-core/external-source-policy.test.mjs
```
