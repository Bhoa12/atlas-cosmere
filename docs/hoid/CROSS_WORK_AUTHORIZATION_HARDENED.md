# Cross-work authorization — hardened contract

## Purpose
Coordinate questions requiring evidence from multiple Cosmere works without allowing one work's reading progress to authorize another.

## Trust boundary
This is provider-neutral orchestration, not authentication or cryptographic verification. Production wiring must inject the scoped evidence registry with server-side receipt signature and provenance verification. The authenticated reader ID must come from trusted server middleware, never from model output or an untrusted request body.

## Input contract
- 1–12 unique scopes, each with exact `workId`, `editionId` and `manifestRevision`.
- Exactly one receipt for every scope and no extra receipts.
- Receipt fields have explicit types: non-empty identity/scope/signature strings and safe integer revision, chapter and timestamp fields.
- Every receipt must match the authenticated principal and its exact work scope before any authorizer call begins.

## Output contract and invariants
- All-or-nothing: denial or error returns empty work and record arrays.
- Each returned record must match its requested work, edition and manifest.
- Each record must have a valid chapter interval whose end does not exceed that work's signed `completedThroughChapter`.
- Evidence is copied as bounded plain JSON data and deeply frozen before it leaves the service.
- Accessors, custom prototypes, cycles, non-finite numbers, sparse arrays and oversized/deep structures are rejected.
- The model/provider cannot widen scopes or supply authority.

## Important limitation
A chapter number is meaningful only within a verified edition-specific manifest. This module does not parse EPUBs, establish chapter semantics, authenticate users, verify signatures or infer narrative dependencies. Those functions remain separate trusted ports.

## Source handling
The declared private Cosmere/Roshar bibliography is catalog metadata only until the actual EPUB structures are inspected. No EPUB passages, full text or unverified plot summaries are stored here. Tests use synthetic records only.

## Test
Run with Node.js 22:
```sh
node --test src/hoid/evidence/crossWorkAuthorization.test.cjs
```
