# Hoid answer-cache scope contract

## Purpose

An answer cache is a derived knowledge surface. It must not outlive the authorization context under which its answer was generated. This contract makes cache identity depend on the complete trusted reader and policy scope.

## Required dimensions

Every cache key requires all of the following server-owned string values:

- `schemaVersion`: exactly `1`;
- `pipelineVersion`: secure answer pipeline version;
- `subjectId`: authenticated reader identity;
- `workId`: canonical bibliographic work;
- `editionId`: immutable imported edition;
- `progressRevision`: trusted reading-progress revision;
- `quarantineRegistryVersion`: version of the active quarantine/lineage policy snapshot.

A change to any dimension produces a different key. In particular, progress advancement, an edition change, a policy/quarantine update, or a pipeline deployment prevents reuse of an answer cached under the earlier context.

## API

- `createAnswerCacheKey(scope)` returns a deterministic SHA-256 key or `null` for invalid input.
- `isAnswerCacheScopeCurrent(cachedScope, currentScope)` returns true only when both complete scopes are valid and identical.

The canonical key is built from a fixed ordered field list. The returned key does not expose reader, work, edition, or revision values.

## Trust boundary

The scope must be assembled by authenticated server-side services. Never accept scope dimensions from:
- mobile/client request bodies;
- model-generated claims or tool arguments;
- retrieved documents;
- provider metadata.

This module does not authenticate a reader, authorize evidence, classify spoilers, or decide semantic support. It is an additional cache-isolation primitive, not a replacement for source authorization or final release revalidation.

## Failure behavior

Missing fields, unknown fields, malformed strings, accessor-backed properties, arrays, unexpected prototypes, and reflection errors return `null` or `false`. A cache miss is always preferable to reuse under uncertain authorization.

## Storage and privacy

Persist only the opaque cache key and the minimum answer payload required by the application. Do not include copyrighted EPUB passages, full source text, or private chapter content in keys, logs, or audit records. Apply tenant-aware access controls to cached payloads as well as keys.

## Integration requirement

The cache adapter must recompute the expected key from the latest trusted server snapshot before returning a cached answer. It must not merely compare a client-provided key. A quarantine registry update must advance its version or explicitly invalidate all affected cache entries and derivatives.
