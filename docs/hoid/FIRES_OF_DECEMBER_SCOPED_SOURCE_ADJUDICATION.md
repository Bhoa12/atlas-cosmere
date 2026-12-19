# Scoped adjudication: Dragonsteel article about The Fires of December

## Source identity

- Publisher: Dragonsteel Books
- Published: 16 December 2026
- Article: *Stepping Through The Pages Into The Fires of December*
- URL: https://www.dragonsteelbooks.com/blogs/the-cognitive-realm/stepping-into-the-fires-of-december

The publisher explicitly labels the article as containing minor spoilers and identifies the work it discusses. This adjudication therefore differs from the 18 December spoiler-stream quarantine: it is scoped to one work, not the entire Cosmere.

## Required policy

1. Keep the source out of ordinary retrieval until the reader has completed `the-fires-of-december`.
2. Do not propagate this work-scoped disclosure to other books or infer cross-work dependencies from it.
3. Retain provenance and policy metadata only. Do not copy the article, extract plot claims, store excerpts, index the body, or create embeddings from it.
4. Keep the record pending human review; an official publisher URL is provenance, not automatic permission to use narrative details.
5. If the work identity, warning scope, or reader completion state is unavailable or ambiguous, deny retrieval.

## Why this is not a Cosmere-wide quarantine

The source's own warning is explicitly minor and tied to this particular book. Treating it as a Cosmere-wide critical source would over-block unrelated works; treating it as ordinary spoiler-free editorial material would under-protect readers. The work-scoped, fail-closed classification preserves the warning's stated scope.

## Validation

Run:

```sh
node --test data/hoid/external-source-adjudications/2026-12-16-fires-of-december-worldbuilding-post.test.mjs
```

The test validates metadata and policy only. It does not ingest or inspect the article body.
