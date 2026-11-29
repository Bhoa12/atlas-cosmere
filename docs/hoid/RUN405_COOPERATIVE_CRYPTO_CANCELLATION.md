# Run 405 — cooperative Ed25519 cancellation and real signature verification

## Purpose

Run 404 bounded the dependency-authorization stage to 15 seconds, but its timeout only stopped the orchestration from waiting. The Ed25519 verification port had no cancellation contract, so an adapter that ignored the timeout could continue running after the caller had returned.

Run 405 propagates a standard AbortSignal through the dependency-review authorization path and extends the existing Noble adapter with cancellation-aware request validation. It also exercises the real root-signature and reviewer-signature path with deterministic test-only keys.

## Cancellation contract

- The dependency gate creates an internal AbortController.
- Its 15-second deadline aborts the controller before returning the timeout result.
- Callers may also supply an optional AbortSignal to authorizeHoidDependencyBoundClaimPromotion.
- The signal is propagated through the dependency-review batch verifier and each Ed25519 verification request.
- Batch verification returns an explicit aborted outcome.
- The dependency authorization layer maps cancellation to a blocked result; it never treats cancellation as a successful or invalid signature.
- The orchestrator races the abort event as well as the verifier promise, so a non-cooperative provider cannot keep the caller waiting.

The cancellation boundary applies to dependency-signature verification. It does not claim to cancel already-started source inspection, GitHub review fetches or native cryptographic operations outside that stage.

## Adapter behavior

The existing createHoidNobleEd25519VerificationPort remains an optional adapter. It is not imported by the provider-neutral core and is not selected implicitly by the application.

Run 405 extends its canonical request parser to accept the optional signal as a data property while continuing to reject accessors and unexpected properties. It checks cancellation before and after synchronous verification. The adapter still uses strict RFC 8032 verification with ZIP-215 relaxed encodings disabled and does not generate keys or access secure storage.

The WebCrypto adapter checks cancellation before importing a key and after the native verify operation. WebCrypto's SubtleCrypto.verify does not expose a cancellation API, so an in-flight native operation may finish after cancellation; its result is discarded by the core verifier.

A third-party verifier that ignores request.signal may continue its own read-only work in the background. The orchestration still returns promptly and never advances to downstream source inspection after cancellation.

## Cryptographic integration tests

The expanded adapter suite uses deterministic test-only Ed25519 key pairs to:
1. sign a canonical trust registry with a real root private key;
2. sign a reviewer-bound payload with a separate reviewer private key;
3. verify both signatures through the Noble adapter and the production batch-verification function;
4. reject malformed or tampered reviewer payloads;
5. prove that cancellation during verification produces an explicit aborted result;
6. reject already-aborted requests before invoking the adapter.

The private keys and messages are synthetic test fixtures. They are not production trust material and must never be reused.

## Authority boundary

- promotionAllowed remains false.
- productionWritePerformed remains false.
- No production editorial registry write.
- No reader-facing publication.
- No change to reader progress.
- No Pull Request merge or auto-merge.
- No EPUB/XHTML text is read, copied or uploaded.

## Validation

The dedicated workflow runs the cancellation, authorization, quorum, trust-registry, signature and Noble adapter suites, followed by strict TypeScript and git diff --check.

A passing test proves the tested contract and adapter behavior. It does not provision production signing keys, select a production crypto adapter, or authorize narrative content.
