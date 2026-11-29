# Run 402 — signed dependency-review authorization

## Purpose

Run 401 added graph-bound dependency-review packets and unsigned reviewer receipts. Run 402 adds a provider-neutral cryptographic authorization layer for that overlay, reusing the existing root-authenticated Ed25519 reviewer trust registry.

The new module is `src/hoid/editorialClaimDependencyAuthorization.ts`.

## Canonical signing payload

`buildHoidEditorialClaimDependencyReviewSigningMessage()` creates a domain-separated payload for an offline or hardware-backed signer. It binds:

- source-catalogue fingerprint and complete validated review-kit fingerprint;
- repository, pull-request number, base/head refs and exact SHAs;
- promotion-manifest path, promotion-plan fingerprint and review-bundle fingerprint;
- dependency-graph fingerprint, atomic-claim review-set fingerprint and dependency-review manifest fingerprint;
- dependency packet ID, atomic claim ID/digest, base claim-review packet ID and exact prerequisite IDs;
- receipt decision, reviewer ID, timestamp, checklist, note codes and reviewer key ID.

The payload contains identifiers and digests only. It does not duplicate claim statements, chapter text, EPUB/XHTML bytes or source passages.

## Authorization contract

`verifyHoidEditorialClaimDependencyReviewAuthorization()`:

1. Revalidates the complete portable editorial review kit.
2. Rebuilds the dependency-review manifest from the kit's exact atomic-claim batch and supplied dependency graph.
3. Requires a complete receipt batch with one approved receipt per dependency packet.
4. Requires an exact one-to-one signature inventory; missing, duplicate and unknown packet IDs fail closed.
5. Rebuilds each canonical signing payload from the current kit, graph, packet and receipt.
6. Verifies the root-signed reviewer trust registry and each reviewer signature through the existing `HoidEd25519VerificationPort`.
7. Enforces reviewer/key identity, key validity, revocation, repository scope, registry expiry and minimum registry revision through the shared verifier.

The cryptographic implementation is injected through a port. The Hoid core does not assume WebCrypto, Expo or Hermes supports Ed25519. The existing WebCrypto adapter remains optional and host-selected.

## Failure behavior

- Missing receipts return `blocked/dependency-receipts-incomplete`.
- Revision-required or rejected receipts return `blocked/dependency-review-needs-revision`.
- Invalid kits, manifests, packet inventories, receipts or signatures fail closed.
- A signature cannot be replayed against a different PR HEAD, promotion plan, review bundle, catalogue, graph, packet, receipt or key ID.
- Accessor-backed objects and malformed signature inventories are rejected without invoking getters.

## Authority boundary

A verified result means only that the dependency-review overlay has been signed by currently trusted reviewer keys for the exact review context.

It does **not** authorize source promotion or reader-facing answers:

- `dependencyReviewAuthorized` is true only for the verified overlay.
- `promotionAllowed` is always false.
- `productionWritePerformed` is always false.
- The production selector and approved-claim registry remain unchanged.
- The host must still run the protected promotion plan, enforce the existing independent reviewer quorum, refresh authoritative reader progress and repeat source-integrity checks before any future promotion.

Reviewer trust-registry signatures and test signatures are separate from GitHub branch protection and GitHub PR approvals. The test verifier is deterministic test-only scaffolding, not production cryptography.

## Validation

The dedicated workflow runs the new authorization tests together with the existing dependency-review, reviewer-signature and portable-review-kit regression suites, followed by TypeScript strict checking.

Tests use existing verified chapter metadata and synthetic dependency-review receipts. They do not extract, copy or upload protected EPUB text.
