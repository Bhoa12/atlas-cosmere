# Hoid answer-cache scope contract

## Purpose

An answer cache is a derived knowledge surface. It must not outlive the authorization context under which its answer was generated. This contract makes cache identity depend on the complete trusted reader and policy scope.

## Required dimensions

Every cache key requires all of the following server-owned string values:

- `schemaVersion`: exactly `2`;
- `pipelineVersion`: secure answer pipeline version;
- `subjectId`: authenticated reader identity;
- `workId`: canonical bibliographic work;
- `editionId`: immutable imported edition;
- `progressRevision`: trusted reading-progress revision;
- `quarantineRegistryVersion`: version of the active quarantine/lineage policy snapshot;
- `sourceRegistryVersion`: version of the canonical source registry and source metadata;
- `authorizationPolicyVersion`: version of the source-access and reader-authorization rules;
- `evidenceSnapshotVersion`: immutable version of the evidence set used to produce the answer.

A change to any dimension produces a different key. Progress advancement, an edition change, a source-registry update, an authorization-policy update, a quarantine update, an evidence-snapshot change, or a pipeline deployment prevents reuse under the earlier context. The v2 schema intentionally invalidates all v1 cache entries.

## API and key protection

The v2 scope explicitly binds cached answers to the source registry, authorization policy, and immutable evidence snapshot. A quarantine version alone is insufficient: source metadata or authorization rules can change without a quarantine event.

- `createAnswerCacheKey(scope, secret)` returns a deterministic HMAC-SHA-256 key or `null` for invalid input.
- `isAnswerCacheScopeCurrent(cachedScope, currentScope, secret)` returns true only when both complete scopes match under the same secret.
- The secret must contain at least 32 UTF-8 bytes and must be obtained from a server-side secret manager. It must never come from the client, model output, retrieved documents, or provider metadata.

A plain unkeyed hash is not sufficient to protect low-entropy identifiers from offline guessing. HMAC prevents an observer without the secret from testing candidate reader/work/edition values. Secret rotation intentionally invalidates old cache keys; use an explicit migration or flush policy rather than accepting mixed key generations.

## Trust boundary

The scope must be assembled by authenticated server-side services. Never accept scope dimensions from client request bodies, model-generated claims or tool arguments, retrieved documents, or provider metadata.

This module does not authenticate a reader, authorize evidence, classify spoilers, or decide semantic support. It is an additional cache-isolation primitive, not a replacement for source authorization or final release revalidation.

## Failure behavior

Missing fields, unknown fields, malformed strings, accessor-backed properties, arrays, unexpected prototypes, weak/missing secrets, and reflection errors return `null` or `false`. A cache miss is always preferable to reuse under uncertain authorization.

## Storage and privacy

Persist only the HMAC cache key and the minimum answer payload required by the application. Do not include copyrighted EPUB passages, full source text, or private chapter content in keys, logs, or audit records. Apply tenant-aware access controls to cached payloads as well as keys. Do not log the HMAC secret.

## Integration requirement

The cache adapter must recompute the expected key from the latest trusted server snapshot before returning a cached answer. It must not merely compare a client-provided key. A quarantine registry update must advance its version or explicitly invalidate all affected cache entries and derivatives.
