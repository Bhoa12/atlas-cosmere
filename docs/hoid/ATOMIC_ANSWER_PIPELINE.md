# Hoid atomic answer pipeline

## Purpose

This provider-neutral coordinator composes the metadata authorization boundary with retrieval, generation, semantic validation, and atomic publication ports. It does not authenticate users itself and does not implement a database transaction.

## Required production port guarantees

- `getAuthenticatedProgress` must derive the reader identity from a verified server session, not a client-supplied progress object.
- `retrieveCandidates` must return metadata for authorization separately from private evidence payload handles. It must not place copyrighted passages in the authorization records.
- `generateDraft` is invoked only after every evidence dependency passes the chapter/edition gate. It receives only payloads whose IDs were authorized.
- `validateDraft` must independently verify every generated claim against the authorized receipts and evidence content. Structural ID matching alone does not establish semantic entailment.
- `publishIfProgressUnchanged` must compare the exact progress revision and persist the answer in one database transaction. A read-then-write sequence outside a transaction is insufficient.

## Failure policy

Any malformed input, missing evidence payload, authorization denial, provider failure, semantic validation failure, revision conflict, or publication error results in abstention. There is no unfiltered fallback.

## Important limits

This module is orchestration, not a complete production security boundary. Its ports must be implemented by authenticated server adapters. JavaScript objects from untrusted plugins/providers must be decoded from bounded JSON before entering this pipeline. The semantic validator must detect unsupported claims and omitted dependencies; the deterministic gate cannot prove that a retrieved evidence set is complete.

## Evidence payload contract

The current runtime accepts only an opaque-handle record with exactly one own enumerable data property: `opaqueHandle`, a non-empty string of at most 512 characters. The boundary creates a detached, frozen, null-prototype copy. Nested objects, raw passage fields, accessors, additional fields, and non-plain values are rejected. This is a transport/reference contract, not evidence that the handle resolves to readable or verified source content.

Adapters must decode bounded JSON before this boundary. JavaScript Proxy traps cannot be neutralized by reflective inspection; arbitrary Proxy objects must never be passed by adapters.

## Copyright

The repository contains only synthetic identifiers and opaque evidence handles in tests. Private EPUB bytes, excerpts, embeddings, and full-text passages must remain in the user's controlled storage.
