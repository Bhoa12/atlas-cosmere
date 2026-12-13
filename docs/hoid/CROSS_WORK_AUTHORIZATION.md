# Cross-work authorization

## Purpose

Coordinate questions that require evidence from more than one Cosmere work without treating one book's chapter progress as permission for another. This module is provider-neutral orchestration; it does not verify signatures or query source files itself.

## Contract

`createCrossWorkAuthorization({ authorizeWork })` receives an injected `authorizeWork` port. Production wiring must connect this port to the scoped evidence registry, which in turn uses server-side receipt verification and independent provenance verification.

Each request contains:
- A bounded plan of 1–12 unique work scopes (`workId`, `editionId`, `manifestRevision`).
- One receipt per work, keyed by exact `workId`.
- An authenticated reader identifier obtained from trusted server middleware.

## Security invariants

1. Every work has its own receipt and is authorized independently.
2. Receipts must match the authenticated reader and exact work, edition and manifest.
3. Duplicate work IDs, extra receipts, missing receipts and malformed objects are rejected.
4. The downstream authorizer is invoked sequentially; no work is authorized from another work's chapter count.
5. Every returned record is checked against the exact scope that requested it.
6. The operation is all-or-nothing. If any work is denied, unavailable or returns cross-scoped evidence, no partial records are returned.
7. Query and receipt scope objects are copied into frozen, own-data-property snapshots before the first await.
8. The model/provider never receives authority to widen the plan or alter a reader's progress.

## Trust boundary

This module does not implement cryptography, authenticate sessions, parse EPUBs or determine narrative dependencies. Those are separate ports/services. The injected authorizer must be the production scoped registry, not a mock or a model-generated decision.

## Source and copyright policy

The declared private Cosmere/Roshar bibliography is catalog metadata only until the actual EPUB structures have been inspected. This module stores no passages, chapter text or derivative summaries. Tests use synthetic identifiers and records only.

## Tests

Run with Node.js 22:

```bash
node --test src/hoid/evidence/crossWorkAuthorization.test.cjs
```
