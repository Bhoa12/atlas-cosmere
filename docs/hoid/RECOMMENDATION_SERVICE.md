# Hoid recommendation service boundary

## Purpose

This application service connects authenticated reader state, an approved reading-order profile, and the metadata catalog to the deterministic recommendation eligibility gate. It is provider-neutral and does not invoke an LLM.

## Trust boundaries

- The HTTP/application caller supplies only an opaque session handle and an optional result limit.
- Runtime adapters are injected once by the trusted server composition root through `createHoidRecommendationService(trustedPorts)`; they are captured in a closure and are never accepted in request data.
- The returned request handler accepts only `sessionHandle` and optional `maxResults`. Unknown properties (including `ports` and `readingOrderProfile`) cause abstention.
- Authentication derives the principal on the server.
- Progress is loaded for that principal; client-supplied progress is ignored.
- The approved profile registry supplies the profile ID, immutable revision, and per-work ranks.
- Catalog entries supply metadata and prerequisite coordinates only. The service assigns profile identity and ranks from the trusted registry; the catalog and caller cannot override them.
- Unknown/unranked works are omitted. Malformed profile, progress, catalog, or adapter data causes abstention.
- The deterministic evaluator enforces edition-specific prerequisite completion and does not infer canon chronology.
- Before returning a recommendation, the service reloads the reader-progress and approved-profile snapshots. If either revision changes during the request, it abstains rather than publishing a result computed against stale state.
- Output contains titles and generic reason codes only, never plot summaries or future narrative details.

## Trusted ports

- `authenticateSession({ sessionHandle }) -> { principalId }`
- `getAuthenticatedProgress({ principalId }) -> { revision, byWork }`
- `loadApprovedReadingOrderProfile({ principalId }) -> { profileId, revision, rankByWork }`
- `loadRecommendationCatalog({ profileId, profileRevision }) -> CatalogEntry[]`

All returned records are treated as untrusted and snapshotted from own data properties. Production adapters must enforce authorization, storage isolation, catalog provenance, monotonic immutable revisions, and consistent reads. The composition root must not expose the port object to request handlers or model providers.

## Non-goals

This service does not read EPUB prose, summarize books, call a model, infer spoiler dependencies, or modify reader progress. It cannot certify narrative correctness; it only enforces metadata eligibility against a trusted prerequisite graph.

## Validation

Run:

```sh
node --test src/hoid/runtime/recommendation-service.test.mjs src/hoid/recommendations/recommend-reading.test.mjs
```

Tests use synthetic works and metadata only. No private EPUB bytes or copyrighted passages are included.
