# Hoid IA — publication conformance matrix

This matrix defines provider-neutral acceptance tests for the answer publication boundary. It contains no narrative content and must be run with synthetic fixtures only.

## Required invariants

1. Evidence is mandatory. An empty evidence set is a denial, not an implicit pass.
2. Scope is per work. Every evidence item must match an explicitly authorized work and edition.
3. Progress is bounded. Evidence beyond the authorized chapter/reading position is denied.
4. Provenance is explicit. Missing, stale, or unverifiable source receipts are denied.
5. The decision is candidate-bound. A decision for one candidate/evidence digest cannot authorize another.
6. Publication is atomic. The host compares expected progress/manifest revisions and writes the answer plus audit metadata in one transaction.
7. Retries are idempotent. Same key and same request returns prior outcome; same key with different content is a conflict.
8. Failures are closed. Exceptions, unknown publisher outcomes, and malformed inputs never produce a publishable result.

## Synthetic test matrix

| Case | Fixture mutation | Expected result |
|---|---|---|
| P-01 | No evidence | Deny; publisher not called |
| P-02 | Evidence from unauthorized work | Deny |
| P-03 | Chapter beyond authorized progress | Deny |
| P-04 | Stale progress revision at commit | Conflict; no answer written |
| P-05 | Stale source-manifest revision | Conflict; no answer written |
| P-06 | Candidate digest differs from evaluated digest | Deny |
| P-07 | Same idempotency key and same request | Return prior committed result; one stored answer |
| P-08 | Same idempotency key, different request digest | Conflict; preserve original answer |
| P-09 | Provenance receipt absent or invalid | Deny |
| P-10 | Gate throws or input accessor throws | Controlled denial |
| P-11 | Publisher returns unknown status | Fail closed; do not report success |
| P-12 | Multi-work answer has one unauthorized work | Deny entire answer |

## Host adapter contract

The host adapter must expose a single transaction-like operation. Within it, validate the idempotency key against the canonical request digest; compare current progress and source-manifest revisions with those evaluated; verify candidate/evidence digest binding; persist the answer and minimal audit metadata together; and return only a documented outcome: committed, already-committed, progress-conflict, or publisher-error.

A preflight read followed by an unrelated write does not satisfy atomicity. The adapter must provide compare-and-commit semantics, such as a database transaction with conditional writes.

## Audit and privacy

Persist stable identifiers, revisions, digests, decision reason codes, and timestamps only as needed. Do not persist or log full EPUB passages, generated quotations, or provider prompts by default. Any original summary must retain provenance to the supporting source location and remain subject to the same progress gate.

## Release gate

A change to the publication path is not considered validated until all matrix cases pass against the actual host adapter, plus the repository typecheck and test suite. Until then, describe the guarantee as a contract, not an implemented runtime property.