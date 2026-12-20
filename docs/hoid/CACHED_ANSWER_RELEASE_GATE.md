# Hoid cached-answer release gate

## Purpose

A cache key match is not permission to return an answer. Cached content is a derived knowledge artifact and must pass fresh, server-side authorization and integrity checks for the current request.

## Contract

`evaluateCachedAnswerRelease(input)` returns only:

- `release_candidate`: all checks supplied by trusted server components passed and the cached scope matches the current scope;
- `cache_miss`: any field is absent, malformed, stale, unexpected, or not literally `true`.

The function never returns cached content and deliberately avoids detailed failure reasons that could become an authorization oracle.

## Required fresh checks

- `sourceAuthorization`: every source remains authorized for this reader, work, edition, and progress boundary;
- `evidenceIntegrity`: the evidence snapshot and its references remain intact;
- `semanticSupport`: each factual claim remains supported by the evidence bound to the answer;
- `quarantineClear`: no source or transitive derivative is quarantined;
- `progressFresh`: trusted progress was re-read for this request;
- `payloadIntegrity`: the stored payload digest was verified against the actual cached payload.

Every value must be the boolean `true`. Truthy strings, numbers, missing fields, and extra fields fail closed.

## Scope and envelope

The cache scope is checked through the v2 HMAC scope contract. The answer envelope binds an opaque answer identifier, a SHA-256 payload digest, and the evidence snapshot version. The evidence snapshot must equal the current trusted scope version.

## Trust boundaries

All input must be assembled by server-side components. Do not accept scope, check results, answer identifiers, or digests from client input, model output, retrieved documents, or provider metadata. The caller must verify the payload digest against the stored payload before setting `payloadIntegrity` to true.

A `release_candidate` is not a command to publish. The publication adapter must still perform its transaction-bound final revalidation and atomic release. A cache miss must fall back to the normal secure-answer pipeline, never to an unfiltered provider response.

## Copyright and privacy

The envelope contains metadata and a digest only. Do not store copyrighted EPUB passages in cache keys, metadata, logs, or test fixtures. Keep cached payload access tenant-scoped and avoid logging reader identifiers or HMAC secrets.
