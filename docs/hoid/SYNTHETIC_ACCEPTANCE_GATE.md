# Hoid synthetic acceptance gate

This module is a narrative-free contract test seam for the first end-to-end Hoid path. It is intentionally independent of Expo, provider SDKs, and private EPUB files.

## Ports

- `readProgress(readerId, workId, editionId)` returns a revisioned progress snapshot.
- `retrieve({ request, progress })` returns candidate evidence records.
- `authorize({ request, progress, candidates })` returns candidate IDs explicitly allowed for this request.
- `generate({ request, evidence })` receives only the authorized evidence subset and returns text plus claim-to-evidence links.
- `review({ request, draft, evidence })` must explicitly approve, report no uncertainty, and enumerate every reviewed claim ID.
- `releaseIfRevisionMatches(...)` is the atomic publication boundary. It must compare the expected progress revision and publish in one transaction/CAS operation.

## Invariants enforced by the coordinator

1. Invalid inputs, missing ports, dependency failures, and malformed progress block.
2. Retrieved evidence is copied into bounded, plain JSON-like snapshots before the authorizer sees it. Accessors, sparse arrays, custom prototypes, symbols, and non-JSON values are rejected without invoking getters.
3. The authorizer receives frozen snapshots; later mutation of retriever-owned objects cannot change what the generator receives.
4. The authorizer cannot introduce evidence IDs that retrieval did not return.
5. The generator never receives candidates outside the authorization result.
6. Every generated claim must cite at least one authorized evidence ID.
7. The reviewer must explicitly approve every claim with no uncertainty.
8. Publication is delegated to an atomic revision check; a stale revision blocks.
9. A blocked result contains no generated answer text.

## Run

```bash
node --test src/hoid/integration/syntheticAcceptanceGate.test.cjs
```

## Scope and limitations

The tests use synthetic IDs only. They prove input snapshotting, orchestration ordering, and fail-closed behavior, not semantic spoiler detection, factual correctness, EPUB parsing, persistence implementation, or production suitability. The adapters must implement their own validation and threat model. The atomic release port must not be implemented as a read followed by an unguarded write/render.

No private EPUB bytes, extracted prose, chapter text, plot summaries, or provider credentials belong in this module or its fixtures.
