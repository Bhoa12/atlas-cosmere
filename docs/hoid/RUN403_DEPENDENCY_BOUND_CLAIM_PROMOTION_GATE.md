# Run 403 — dependency-bound claim promotion gate

## Purpose

Run 402 authenticated the dependency-review overlay, but that result was separate from the existing trusted-host claim-promotion path. Run 403 adds one fail-closed composition entry point:

`src/hoid/dependencyBoundClaimPromotion.ts`

It does not replace the specialized authorities. It requires them to succeed in sequence and binds their results to one host-pinned trust context.

## Gate sequence

1. Validate the exact orchestration input shape and read trusted-host fields only through own data properties.
2. Load the repository-scoped bootstrap configuration from the host-pinned bootstrap port.
3. Read the durable trust-registry minimum revision. A missing, invalid, unavailable or rolled-back revision blocks the operation.
4. Verify every dependency-review receipt and Ed25519 signature using the root key from that bootstrap, the same trust registry and verifier supplied to the trusted-host authority, and the persisted minimum registry revision.
5. Only after dependency authorization succeeds, run the existing atomic-claim/source parity preflight. It rechecks approved-claim bindings, exact-unit policies and the digest of each inspected source document.
6. Delegate to the existing trusted-host authority. That path independently verifies the whole-bundle reviewer quorum, signed packet promotion, protected GitHub review and authoritative progress before and after the asynchronous review fetch.
7. Compare the bootstrap fingerprint, persisted registry revision and review-kit fingerprint across both paths. Any drift fails closed.

## Context binding

The dependency-review verifier and the trusted-host promotion authority use:

- the same host-pinned root key;
- the same trust-registry snapshot and Ed25519 verification port;
- the same repository scope and clock input;
- a durable minimum registry revision;
- the exact review-kit fingerprint and promotion plan.

The second bootstrap/revision check inside the trusted-host authority remains authoritative. Run 403 additionally compares its returned bootstrap fingerprint and persisted registry revision with the dependency authorization result, preventing a successful first gate from being combined with a different trust context later.

## Result and authority boundary

A successful result reports only bounded metadata: fingerprints, verified packet/document counts and the number of whole-bundle reviewers.

It means the dependency overlay, source/claim parity, editorial quorum, protected review and live-progress checks all passed for the same context. It is only readiness for a maintainer commit.

The result always carries:

- `promotionAllowed: false`
- `productionWritePerformed: false`

This module does not write the approved editorial registry, publish reader-facing claims, merge a Pull Request or modify reading progress. The production selector remains unchanged and still requires its own trusted-host authorization path.

## Failure behavior

The gate fails closed for:

- malformed or accessor-backed input;
- missing/expired bootstrap configuration;
- missing, unavailable, invalid or rolled-back revision state;
- incomplete, rejected or invalid dependency receipts;
- invalid dependency signatures or trust registry;
- claim/evidence/source parity failures;
- whole-bundle quorum, signed promotion, protected-review or live-progress failures;
- bootstrap, registry revision or review-kit drift between stages.

Dependency verification occurs before source-document access. A missing or invalid dependency approval therefore cannot trigger source inspection or the downstream trusted-host promotion path.

## Provider and source boundaries

The Ed25519 implementation remains behind the existing verification port. The new composition layer adds no provider SDK, model prompt, credential or platform-specific crypto dependency.

The user's private EPUBs remain a metadata-only catalogue for this workflow. Tests use synthetic inputs and existing verified chapter metadata; no protected chapter prose, EPUB/XHTML bytes or private source passages are copied into the repository.

## Validation

The dedicated workflow runs the new fail-closed composition tests and regression suites for dependency authorization, source/claim preflight, reviewer quorum, trusted-host promotion and durable trust-registry revision handling, followed by TypeScript strict checking.

## Deferred work

The new gate is an explicit host-side orchestration API, not yet wired to the UI or production registry writer. A later integration must invoke it from the trusted host and keep the final production write behind the existing independent promotion boundary. No production assignments are activated by this run.
