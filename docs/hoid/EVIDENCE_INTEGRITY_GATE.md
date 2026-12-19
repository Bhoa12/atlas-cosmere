# Hoid evidence integrity gate

## Purpose

The evidence integrity gate checks that every generated claim references one or
more evidence identifiers in the exact reader, work, edition and progress
revision context. It rejects missing, duplicate, unresolved, unreviewed or
unauthorized evidence. It intentionally accepts metadata and opaque evidence
handles only; it is not an EPUB text store.

## Trust boundary

This module validates structural consistency. It does **not** authenticate a
reader, verify a cryptographic signature, establish that a passage says what a
claim says, or independently decide spoiler eligibility. The server must:

1. derive reader identity and progress from an authenticated session;
2. resolve source and edition identifiers against the private-source registry;
3. authorize every evidence handle against the trusted reading frontier;
4. verify signed authorization receipts in a server-side adapter;
5. pass the resulting bundle through this gate;
6. run semantic claim-to-evidence verification before publication.

Never accept a client-supplied `authorization: "allow"` as proof. That field is
only a normalized result after trusted server-side verification.

## Privacy and copyright

Evidence records contain source identifiers, edition identifiers, chapter
ordinals, digests and opaque IDs. Do not put EPUB text, long quotations,
chapter prose, or generated embeddings in this contract. Store only original
summaries that are independently written and traceable to reviewed source
metadata/evidence.

## Failure policy

All malformed or mismatched contexts fail closed. A failure means no narrative
answer is published; the caller may return a spoiler-safe abstention message.

## Verification

Run:

```sh
node --test packages/hoid-core/evidence-integrity-gate.test.mjs
```

The current tests cover exact context binding, authorization status, source
digest shape, duplicate identifiers, citation resolution and input immutability.
Production readiness additionally requires signed receipt verification,
database transaction tests, semantic support checks and adversarial tests.
