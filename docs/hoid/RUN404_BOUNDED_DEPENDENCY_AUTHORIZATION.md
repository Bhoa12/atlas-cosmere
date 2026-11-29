# Run 404 — bounded dependency authorization and composition coverage

## Purpose

Run 403 introduced the host-side composition gate for dependency-review authorization and the existing trusted-host promotion preflight. Its dependency-signature stage awaited the verifier without a deadline. A stalled provider-neutral Ed25519 verification port could therefore keep the orchestration pending indefinitely.

Run 404 adds a fixed 15-second deadline around that stage and an explicit composition test suite.

## Deadline contract

The exported constant `HOID_DEPENDENCY_AUTHORIZATION_TIMEOUT_MS` is 15,000 ms.

The gate now distinguishes:

- `verified`: dependency receipts and signatures passed; downstream preflight may begin;
- `blocked`: the dependency review is incomplete or requires revision;
- `timeout`: verification did not settle before the deadline; the orchestration returns `dependency-authorization-timeout`;
- `unavailable`: the verification operation rejected; the orchestration returns an invalid authorization result.

Timeouts are fail-closed. A timed-out operation never creates the trusted-host promotion adapter and never starts source-document inspection.

## Cancellation limitation

The current Ed25519 verification port does not accept an `AbortSignal`. The orchestration deadline therefore bounds how long the caller waits and prevents downstream work, but it cannot forcibly stop a verifier implementation that is already running. The late result is discarded. The verifier adapter must remain read-only; a future contract revision may add cooperative cancellation.

## Composition tests

`dependencyBoundClaimPromotion.integration.test.ts` uses test doubles for the specialized authorities to verify the orchestration contract independently of their cryptographic implementations.

It covers:

1. successful gate ordering and metadata-only readiness;
2. dependency review blocked before trusted-host promotion;
3. dependency verification timeout before downstream work;
4. trust-revision drift between the two authorization stages;
5. malformed orchestration input rejected before bootstrap access.

These are composition tests, not a substitute for real Ed25519 end-to-end fixtures. The individual authorization, quorum, source-preflight, bootstrap and revision-store suites continue to test their own contracts.

## Authority boundary

A successful composition result remains readiness for a maintainer commit only:

- `promotionAllowed: false`
- `productionWritePerformed: false`

No production registry write, reader-facing publication, progress mutation or Pull Request merge is performed.

## Source and copyright boundary

The tests use synthetic metadata and mocked authority results. They do not read, copy, embed or upload EPUB/XHTML text. The private bibliography remains metadata-only; no new narrative facts are asserted by this run.
