# Hoid answer API wire contract

## Purpose

Define one strict, provider-neutral request/response boundary shared by the mobile gateway and a future authenticated backend. This avoids drift between separately developed client and server code.

## Request

The client sends exactly:

```json
{ "message": "..." }
```

The client must not send reader identity, book/work, edition, chapter, completed progress, evidence IDs, source IDs, provider/model selection, or spoiler flags. The backend derives all of these from an authenticated session and trusted repositories.

The message is trimmed, must be non-empty, and is limited to 12,000 characters at this protocol boundary. Production must additionally apply authentication, rate limiting, abuse controls and request-size limits at the HTTP server.

## Response

The server returns:

```json
{
  "answer": "Original explanation",
  "citations": [
    {
      "evidenceId": "opaque-evidence-id",
      "sourceId": "opaque-source-id",
      "workId": "canonical-work-id",
      "editionId": "edition-id",
      "unitId": "reading-unit-id"
    }
  ],
  "progressRevision": "opaque-revision",
  "spoilerAuthorization": "passed"
}
```

All citation fields are opaque identifiers. The client must not infer chapter ordering or canon status from these IDs.

## Trust boundaries

- Authentication and reader progress are server-owned.
- The backend resolves the canonical work and edition from trusted state.
- Source lineage, editorial review, canon classification and reader-specific spoiler policy are server-side gates.
- Provider adapters receive only authorized evidence.
- Claim-to-evidence support is independently checked before publication.
- Progress must be revalidated atomically with answer persistence/publication.
- Client response validation is defense in depth, not proof that the server behaved correctly.

## Failure behavior

Reject malformed requests and responses. Never fall back to canned Cosmere answers, local model output, or unverified narrative text. A backend outage must produce a non-narrative service error.

## Scope

This contract does not implement an HTTP server, authentication, PostgreSQL, retrieval, provider SDK, or private EPUB ingestion. It defines a versioned seam for those implementations. No private EPUB bytes, excerpts, summaries, or embeddings are included.

## Tests

```sh
node --test src/hoid/contracts/answer-api-contract.test.mjs
```
