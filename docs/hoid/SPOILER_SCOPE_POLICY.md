# Hoid spoiler scope policy

Status: proposed policy contract (metadata-only; not an implementation claim).

## Purpose

Define how Hoid decides whether a claim is safe for a reader whose progress differs by work, edition and reading unit. A single boolean such as `booksRead` is insufficient: it cannot represent partial books, editions, novellas or cross-work dependencies.

## Canonical reader scope

The server resolves an immutable request snapshot:

- `readerId`: derived from the authenticated session, never accepted as authority from the client.
- `progressRevision`: monotonic revision for the reader's progress ledger.
- `works[]`: work ID, edition ID, verified manifest digest, last completed reading-unit ordinal and progress revision.
- `policyVersion`: exact spoiler policy version applied to the request.

A missing, ambiguous, stale or unverified work entry grants no narrative access. The client may propose a reading position, but only the server-side progress authority can commit it.

## Evidence admission

An evidence record is admissible only when all of the following match the captured scope:

1. work ID and edition ID;
2. verified manifest digest;
3. stable reading-unit ID and ordinal;
4. source-content digest and ingestion status;
5. the unit ordinal is at or before the reader's completed boundary.

Do not infer chapter meaning from EPUB spine order. A spine item is a reading unit until a verified navigation/heading map establishes a chapter label. Do not silently migrate progress between editions or changed manifests.

## Claim scope and cross-work dependencies

Every generated factual or interpretive claim must list its evidence IDs and the works it depends on. A claim is denied if any required dependency is unread, unknown, unverified or outside the reader's boundary. The system must not infer that reading a later-published work authorizes an earlier-published work, or vice versa.

Maintain separate metadata for:
- publication order;
- in-world chronology (only where supported by verified metadata);
- recommended reading order;
- explicit spoiler/dependency edges.

These are not interchangeable. An absent dependency edge means **unknown**, not safe. Recommendations may name an unread title and give spoiler-free reasons based on public metadata, but must not disclose plot facts, twists, character fates or hidden connections from that work.

## Semantic review

Review each claim independently. Required outcomes:
- factual support: supported / unsupported / uncertain;
- spoiler risk: none / direct / indirect / cross-work / unknown.

Only `supported + none` is eligible. Unsupported, uncertain, direct, indirect, cross-work and unknown all reject the entire answer. A reviewer must bind its decision to the exact ordered claim payload and immutable evidence content digests. A digest proves payload identity, not truth or reviewer independence; reviewer identity and provenance must be authenticated separately.

## Release protocol

1. Capture authenticated progress snapshot and policy version.
2. Retrieve evidence strictly within that snapshot.
3. Generate an untrusted draft through a provider port.
4. Validate claim-to-evidence membership.
5. Run independent claim-level semantic review.
6. Re-read authoritative progress after review.
7. Publish only in a transaction that compares the captured progress revision and commits the answer/idempotency record atomically.

Any timeout, missing dependency, provider/reviewer failure, digest mismatch, progress drift or unconfirmed commit results in abstention. Never return the draft as a fallback.

## Synthetic conformance cases

These cases contain no Cosmere plot facts and can be used as test fixtures:

| Case | Reader scope | Candidate claim dependency | Expected |
|---|---|---|---|
| SCOPE-001 | Work A through unit 12 | Work A unit 8 | Eligible for semantic review |
| SCOPE-002 | Work A through unit 12 | Work A unit 13 | Reject |
| SCOPE-003 | Work A complete; Work B absent | A claim depends on A and B | Reject |
| SCOPE-004 | Work A complete; Work B progress unknown | Claim depends on B | Reject |
| SCOPE-005 | Work A edition E1 | Evidence from edition E2 | Reject |
| SCOPE-006 | All cited units admitted; semantic risk indirect | Any claim | Reject whole answer |
| SCOPE-007 | Reader has not started Work B | Recommendation names Work B only, using verified public metadata | Allow spoiler-free recommendation |
| SCOPE-008 | Publication order known; chronology/dependency unknown | Claim assumes chronological authorization | Reject |

## Bibliography boundary

The user-declared private catalog is metadata input only: the 17 listed works in `cosmere.epub`, plus the five main Roshar novels, `Danzante del Filo` and `Esquirla del amanecer`. This document does not assert that source bytes are mounted, parsed or ingested. No copyrighted passages or plot-derived summaries belong in this repository artifact.

Public catalog candidates such as *The Fires of December* must remain distinct from privately ingested sources until a lawful, verified source and manifest are actually supplied.
