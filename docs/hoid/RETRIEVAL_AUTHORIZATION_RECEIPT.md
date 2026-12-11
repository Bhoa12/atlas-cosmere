# Retrieval authorization receipt

## Purpose

This module converts a chapter-scoped retrieval result into a minimal, immutable authorization receipt. It is a boundary adapter between retrieval and later claim evaluation/publication.

## Required invariants

- The retrieval result must be explicitly successful and contain at least one evidence item.
- The retrieval progress revision must exactly match the request revision.
- Every evidence item must match the requested work, edition and manifest revision.
- Every evidence chapter ordinal must be at or before the reader's completed ordinal.
- Evidence identifiers must be unique.
- Malformed, stale, future, empty or mismatched results abstain (fail closed).

## Data minimization

The receipt contains evidence identifiers and provenance metadata only. It deliberately omits summaries, excerpts and source text. Downstream components must resolve authorized content through a separately controlled evidence service.

## Limitations

This module does not prove that evidence supports a claim, discover missing cross-work dependencies, detect semantic or indirect spoilers, authenticate the source itself, or perform atomic publication. Those remain separate responsibilities. A successful receipt is necessary, not sufficient, for answer release.

## Test

Run:

```sh
node --test src/hoid/core/retrievalAuthorizationReceipt.test.cjs
```
