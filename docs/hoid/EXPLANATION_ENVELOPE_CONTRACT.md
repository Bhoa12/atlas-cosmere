# Evidence-linked explanation envelope

## Purpose

This provider-neutral boundary defines how Hoid represents explanatory claims without allowing a language model to blur canon, interpretation, and speculation.

## Claim kinds

- `fact`: a statement presented as directly supported by authorized source evidence.
- `inference`: an interpretation derived from one or more authorized evidence receipts.
- `hypothesis`: a clearly labeled possibility that is not established as canon.

Every claim must cite at least one evidence receipt authorized by the server for the reader's current progress. A hypothesis label is not permission to cite future or inaccessible material.

## Contract

The structural validator accepts a summary, claims, and the exact authorized evidence-ID set. It rejects unknown claim kinds, missing evidence, duplicate identifiers, duplicate evidence references, accessor-backed objects, and any citation outside the authorized set.

The returned value is a fresh frozen projection. Provider-only fields and raw source excerpts are not copied into it.

## Security and correctness boundaries

1. Evidence IDs must originate from the server-side authorization pipeline.
2. The model cannot add evidence IDs or modify the authorized set.
3. Structural validity does not prove semantic truth. A separate semantic validator remains mandatory.
4. The upstream spoiler gate remains responsible for work, edition, chapter, dependencies, and progress.
5. The envelope contains original summaries and claim text only; it must not contain copied passages from copyrighted EPUBs.
6. If a claim cannot be supported by accessible authorized evidence, the response must abstain or label a genuinely evidence-based inference as such. It must not fabricate a citation.

## Verification

```sh
node --test src/hoid/runtime/validate-explanation-envelope.test.mjs
```
