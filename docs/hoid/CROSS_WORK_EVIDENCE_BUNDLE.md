# Cross-work evidence bundle authorization

## Purpose

Some explanations depend on evidence from several Cosmere works. A single-work
chapter check is insufficient: each work has its own edition and reading frontier.
This gate authorizes a complete evidence bundle across works and fails closed if
any source, unit, prerequisite, digest, edition, or spoiler-risk check fails.

## Contract

- Every source is bound to source ID, work ID, edition ID, manifest revision,
  digest, verification status, and spoiler-risk classification.
- Every evidence unit is bound to one source and one structural ordinal, plus
  the complete list of prerequisite ordinals.
- Progress is evaluated independently for each work and edition by the existing
  canonical chapter-frontier gate.
- High/critical sources require explicit consent scoped to the same reader,
  work, digest, and single request.
- Input records and arrays are snapshotted from own data properties. Accessors,
  sparse arrays, extra properties, duplicate IDs, and malformed records are denied.
- Authorization is all-or-nothing. A failure returns no partial receipt list.

## Non-goals

This is a metadata-only policy module. It does not retrieve narrative text,
infer dependencies, authenticate a session, call an LLM, or persist progress.
The production orchestrator must use its receipts as the sole allow-list for
payload resolution and must publish only after semantic validation and a
progress-revision compare-and-swap.

## Validation

Run:

`node --test src/hoid/runtime/authorize-evidence-bundle.test.mjs`

Fixtures use synthetic work IDs and metadata only. No private EPUB bytes,
copyrighted passages, summaries, or embeddings are stored here.
