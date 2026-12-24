# Provider-neutral generation port

## Purpose

Define one stable, non-streaming interface between Hoid orchestration and any
language-model vendor. Vendor SDK types, response objects, exception messages,
tool-call payloads, and provider-specific metadata must not cross this boundary.

## Contract

The orchestrator calls `generateCandidate({ port, request })`. The request is
an immutable record containing a request identifier, digest of the already
authorized input bundle, the prompt, a response-format identifier, and an
output-token ceiling. The adapter returns only candidate text, one normalized
finish reason, and normalized token usage.

Unknown fields, accessors, malformed usage, unsupported finish reasons, and
provider exceptions fail closed. Provider exceptions are replaced with a
stable error code so credentials, account metadata, and vendor payloads cannot
leak through ordinary error handling.

## Security boundary

- The orchestrator MUST apply source admission and reader-progress evidence
  authorization before constructing the prompt.
- The prompt MUST contain only evidence authorized for the reader, work,
  edition, and current chapter frontier.
- This port deliberately does not implement semantic spoiler detection,
  factual entailment, claim verification, authentication, or persistence.
- Candidate text MUST NOT be streamed or shown to the reader. It remains an
  internal value until claim/evidence verification and the durable publication
  transaction have both succeeded.
- The adapter MUST NOT receive private EPUB files or unrestricted source
  documents; only the minimum authorized prompt bundle is passed.
- A provider adapter may be replaced without changing Hoid contracts or
  security policy.

## Validation

Run:

```sh
node --test packages/hoid-core/generation-port.test.mjs
```

The focused GitHub Actions workflow runs the same test file on Node.js 22.
Tests use synthetic data only and make no network or vendor API calls.
