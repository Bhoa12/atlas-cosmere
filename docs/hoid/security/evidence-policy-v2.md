# Hoid evidence policy v2

## Purpose

This module is a provider-independent, fail-closed authorization boundary for retrieved evidence. It evaluates metadata only; it does not inspect, summarize, embed, or reproduce copyrighted narrative text.

## Required progress contract

- `bookId`: stable identifier for the selected work.
- `editionId`: stable identifier for the reader's edition.
- `maxUnitIndex`: highest completed/authorized reading unit, zero-based.

## Required evidence contract

- `id`: stable evidence identifier.
- `bookId` and `editionId`: exact scope match.
- `unitIndex`: zero-based location in the normalized reading manifest.
- `scope`: currently only `book` is authorized.
- `sourceStatus`: must equal `verified`.

Missing, malformed, unknown, cross-book, cross-edition, global-Cosmere, or future evidence is denied. No fuzzy title matching or implicit edition fallback is performed.

## Important integration invariant

Call `filterEvidenceV2` before prompt/context construction. Rejected records must not be sent to a model provider, reranker, summarizer, cache warmer, or citation renderer. A later response validator should independently verify that every cited evidence ID belongs to the allowed set.

## Limitations

The policy assumes that `unitIndex` values come from a trusted, immutable reading manifest. It does not establish chapter ordering itself and must not be connected to user progress until manifest identity and migration rules are implemented.

## Test

```bash
node --test packages/hoid-core/evidence-policy-v2.test.mjs
```
