# Hoid IA Run 421 — authenticated evidence-balance review receipts

## Objective

Run 420 introduced a dual-review staging result, but reviewer identifiers were only distinct labels. Run 421 binds that exact assessment to two detached Ed25519 signatures verified by the existing root-authenticated, repository-scoped reviewer trust registry.

This closes the gap between a digest that detects mutation and a cryptographic receipt that authenticates who endorsed the review.

## Runtime-only signing metadata

reviewHoidEpistemicEvidenceBalance stores a minimal signing descriptor in a private WeakMap only for consensus and disputed results:

- assessment digest;
- exact claim digest;
- exact evidence digest;
- the two canonical reviewer IDs and review timestamps.

The metadata is not serialized into the result, does not expose rationales or evidence IDs, and cannot be recovered from JSON. A copied or restored result is not signable.

Incomplete and invalid reviews have no signing descriptor.

## Detached signature payload

buildHoidEvidenceBalanceReviewSigningMessage builds a domain-separated canonical tuple. It binds:

- repository full name and pull-request number;
- base and head refs plus exact commit SHAs;
- assessment digest;
- claim and evidence digests;
- reviewer ID and canonical review timestamp;
- reviewer key ID.

The detached receipt contains only schema version, Ed25519 algorithm, reviewer ID, key ID and a 64-byte hexadecimal signature. It contains no claim prose, rationale, evidence IDs, chapter locators, EPUB content or provider payload.

Any change to the review, reviewer, key, PR, base or head changes the signed message and invalidates the receipt.

## Trust verification

verifyHoidEvidenceBalanceReviewSignatures delegates cryptographic and identity checks to the existing verifyHoidReviewerBoundPayloadSignatures implementation in editorialReviewSignatures.ts.

That verifier checks the root-signed trust registry, minimum persisted registry revision, key status, key validity interval, reviewer-to-key binding, repository allowlist and Ed25519 signatures. The host supplies the verifier port; the Hoid domain module does not import a provider SDK or own private keys.

Exactly two distinct reviewer identities and two distinct key IDs are required. The set must match the canonical reviewers retained by the original in-memory review result.

## Capability and authority boundary

A successful verification returns a frozen object marked in a private WeakSet. Structural copies and JSON-restored results fail isHoidAuthenticatedEvidenceBalanceReview.

This capability means only that both reviewers cryptographically endorsed the exact staging assessment in the exact PR context. It does not:

- approve or promote an editorial claim;
- resolve a disputed assessment;
- convert a theory into a fact;
- authorize an answer or provider request;
- change reading progress or book scope;
- unlock source evidence or spoiler dependencies;
- write the production knowledge registry.

The result explicitly reports productionAuthority: none and spoilerUnlockEffect: none.

## Validation

The dedicated workflow runs:

- authenticated evidence-balance receipt tests;
- the Run 420 evidence-balance contract tests;
- the existing editorial Ed25519 trust-registry tests;
- exact-unit runtime regressions;
- strict TypeScript with ES2020 and DOM types;
- git diff --check against the Run 420 base.

The test verifier is deterministic and synthetic. It validates message binding and trust-policy behavior; it is not a production cryptographic implementation. The existing WebCrypto adapter remains the optional host adapter and its RFC 8032 vector test is included.

## Source and spoiler policy

The signature contract uses only reviewed identifiers, SHA-256 digests, timestamps and PR metadata. It does not read or upload cosmere.epub, Roshar EPUB bodies, XHTML, quoted passages, chapter text or private locators.

All synthetic fixtures validate mechanics only and do not assert Cosmere facts, chronology or reading order.
