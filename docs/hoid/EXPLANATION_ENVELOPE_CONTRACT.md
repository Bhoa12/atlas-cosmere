# Evidence-linked explanation envelope

## Purpose

This provider-neutral boundary represents original explanations without allowing a language model to blur canon, interpretation, and speculation.

## Claim kinds

- `fact`: directly supported by authorized source evidence.
- `inference`: an interpretation derived from one or more authorized evidence receipts.
- `hypothesis`: a clearly labeled possibility that is not established as canon.

Every claim and the top-level summary must cite at least one receipt from the server-authorized evidence set. A hypothesis label never permits future or inaccessible evidence.

## Contract

The provider returns only:
- `summary`: an original, bounded summary string.
- `summaryEvidenceIds`: non-empty dense list of receipt IDs.
- `claims`: non-empty dense list of typed claims, each with at least one receipt ID.

The server passes the authorized receipt IDs as a separate second argument to `validateExplanationEnvelope(input, authorizedEvidenceIds)`. They are never accepted from provider output. Unknown fields (including a provider-supplied `authorizedEvidenceIds`) are rejected.

All arrays must be ordinary dense arrays with own data properties. Sparse arrays, accessors, modified prototypes, duplicate IDs, unknown keys, oversized collections and references outside the server-authorized set are rejected. The result is a fresh frozen projection.

## Trust boundary

The validator operates on inert data values produced by a trusted JSON decoding boundary. JavaScript Proxy traps can execute during reflective inspection and cannot be reliably detected without invoking traps. Therefore do not pass arbitrary live objects or provider SDK objects directly: bound the serialized response size, decode with `JSON.parse` in the trusted server process, then validate the resulting data-only value. Proxy resistance is not claimed.

## Security and correctness boundaries

1. Authorized evidence IDs originate only from the server-side authorization pipeline and are supplied out-of-band from provider output.
2. The model cannot add evidence IDs or modify the authorized set.
3. Structural validity does not prove semantic truth. A separate semantic entailment validator remains mandatory.
4. The upstream spoiler gate remains responsible for work, edition, chapter, dependencies and reader progress.
5. The envelope contains original summaries and claim text only; it must not contain copied passages from copyrighted EPUBs.
6. If a statement cannot be supported by accessible authorized evidence, Hoid must abstain rather than fabricate a citation.

## Verification

```sh
node --test src/hoid/runtime/validate-explanation-envelope.test.mjs
```
