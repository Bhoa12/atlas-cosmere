# Evidence-linked explanation envelope

## Purpose

This provider-neutral boundary represents original explanations without allowing a language model to blur canon, interpretation, and speculation.

## Claim kinds

- `fact`: directly supported by authorized source evidence.
- `inference`: an interpretation derived from one or more authorized evidence receipts.
- `hypothesis`: a clearly labeled possibility that is not established as canon.

Every claim **and the top-level summary** must cite at least one evidence receipt authorized by the server for the reader's current progress. A hypothesis label never permits future or inaccessible evidence.

## Contract

The validator accepts:
- `summary`: an original, bounded summary string.
- `summaryEvidenceIds`: non-empty dense list of receipts supporting the summary.
- `claims`: non-empty dense list of typed claims, each with at least one receipt.
- `authorizedEvidenceIds`: non-empty dense set created by the server authorization pipeline.

All arrays must be ordinary dense arrays with own data properties. Sparse arrays, accessors, modified prototypes, duplicate IDs, unknown keys, oversized collections and references outside the authorized set are rejected. The result is a fresh frozen projection.

## Security and correctness boundaries

1. Evidence IDs originate only from the server-side authorization pipeline.
2. The model cannot add evidence IDs or modify the authorized set.
3. Structural validity does not prove semantic truth. A separate semantic entailment validator remains mandatory.
4. The upstream spoiler gate remains responsible for work, edition, chapter, dependencies and reader progress.
5. The envelope contains original summaries and claim text only; it must not contain copied passages from copyrighted EPUBs.
6. If a statement cannot be supported by accessible authorized evidence, Hoid must abstain rather than fabricate a citation.

## Verification

```sh
node --test src/hoid/runtime/validate-explanation-envelope.test.mjs
```
