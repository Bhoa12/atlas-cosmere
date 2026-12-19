# Hoid secure client gateway

## Decision

The current mobile screen must not call an AI provider directly or collect provider API keys. A mobile application is a public client: any embedded key can be extracted. The client also cannot authoritatively assert which books or chapters a reader has completed.

## Request contract

`POST /v1/hoid/answers`

Headers:
- `Authorization: Bearer <short-lived user session token>`
- `Content-Type: application/json`

Body:
```json
{ "message": "..." }
```

The client deliberately sends no reader ID, book list, chapter, edition, evidence IDs, provider name, model name, or spoiler flags. The server must authenticate the token, load the reader's progress and selected edition from trusted storage, resolve evidence from the verified catalogue, apply the chapter and cross-work spoiler gates, call a provider through a server-side adapter, validate claims/citations, recheck the progress revision, and only then publish.

## Required response contract

```json
{
  "answer": "Original explanation",
  "citations": [],
  "progressRevision": "opaque-revision",
  "spoilerAuthorization": "passed"
}
```

The client rejects responses missing any required field. This response marker is a protocol assertion, not a cryptographic proof; production must authenticate the server over TLS and enforce every gate server-side. The client check is defense in depth, not the security boundary.

## Fail-closed behavior

- No configured HTTPS backend: no request.
- No authenticated session: no request.
- Network/server failure: no local model or canned answer fallback.
- Missing spoiler authorization, progress revision, or citations array: reject response.
- Provider credentials remain exclusively in server-side secret storage.

## Current limitation

The repository's main branch has no authenticated Hoid backend or session provider. Therefore this PR intentionally disables direct-provider and local canned-response behavior until that trusted backend exists. It does not claim that end-to-end Hoid is operational.

## Validation

Run:
```sh
node --test src/services/hoidGateway.test.mjs
```

No EPUB bytes, excerpts, summaries, embeddings, or copyrighted narrative text are included.
