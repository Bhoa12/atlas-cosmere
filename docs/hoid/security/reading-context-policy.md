# Reading-context evidence policy

## Purpose

This module authorizes narrative evidence against a reader's confirmed position in one
specific work and edition. It is independent of model and retrieval providers.

## Trust boundary

The policy is a final deterministic gate, not a source of truth. The caller must obtain
progress from the trusted progress service and evidence metadata from the trusted
ingestion/provenance pipeline. A client must never be allowed to set
`manifestVerified`, `provenanceStatus`, or an ordinal directly.

## Authorization requirements

An evidence item is allowed only when all of the following hold:

1. Progress has non-empty book, edition and manifest identifiers.
2. The manifest has been verified by the ingestion service.
3. The reader's last completed ordinal is a safe integer (or -1 for no completed unit).
4. Evidence provenance is exactly `verified`.
5. Evidence scope is exactly `book`; global and cross-book evidence is denied.
6. Book, edition and manifest identifiers match exactly.
7. Evidence ordinal is not later than the reader's last completed ordinal.

Any missing or malformed field denies access. The filter returns allowed evidence separately
and rejected descriptors containing only an evidence ID and reason code—never rejected
narrative content. Do not send rejected records or unfiltered retrieval results to a model.

## Integration invariant

Run this gate before prompt/context construction. Never pass the rejected collection,
retrieval snippets, or unfiltered search results to a provider. A post-generation check
is supplementary and cannot replace pre-generation filtering.

## Limitations

This first contract uses a single ordered reading-unit ordinal. It does not infer reading
order between books, series, novellas or interludes. Cross-book explanations require a
future explicit multi-work authorization model; until then they are denied. It also does
not verify EPUB bytes, signatures, source truth, or the user's identity. Those are upstream
responsibilities.

## Tests

Run with Node's built-in test runner:

```bash
node --test packages/hoid-core/reading-context-policy.test.mjs
```
