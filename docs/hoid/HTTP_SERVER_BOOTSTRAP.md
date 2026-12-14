# Hoid HTTP server bootstrap

This module is a minimal Node.js transport boundary, not a production deployment.

## Ports

- \`authenticate(req)\` must verify a server-owned session and return a trusted
  \`readerId\`. It must not infer identity from JSON request fields.
- \`executeAnswer({ readerId, question, idempotencyKey })\` must invoke the
  canonical vertical answer flow. It owns progress lookup, source/evidence
  authorization, provider invocation, claim/spoiler validation, progress
  revalidation and atomic publication.

The HTTP layer has no provider SDK, database access, EPUB access, or spoiler
policy. It accepts only a published result with an answer ID and content.
Every other result or dependency failure is returned as a generic unavailable
response.

## Routes

- \`GET /healthz\`: transport liveness only; it does not claim database,
  document-catalogue, provider, or answer-pipeline readiness.
- \`POST /v1/answers\`: authenticated JSON question.

Client-supplied reader IDs, progress, evidence, provider names and publication
flags are ignored. Request bodies are bounded; responses are non-cacheable.

## Run tests

\`\`\`bash
node --test src/hoid/server/server.test.cjs
\`\`\`

## Explicit production gaps

Before deployment, provide concrete authentication and canonical answer-flow
adapters, TLS termination, rate limiting, request timeouts, structured audit
logging with sensitive-data redaction, idempotency storage, database readiness
checks and operational monitoring. This bootstrap does not ingest private EPUBs
and makes no claim that any chapter content has been read or indexed.
