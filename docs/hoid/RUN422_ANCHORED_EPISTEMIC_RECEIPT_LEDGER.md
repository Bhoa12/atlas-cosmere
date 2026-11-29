# Hoid IA Run 422 — anchored append-only epistemic receipt ledger

## Objective

Run 421 authenticated two independent editorial reviews with Ed25519, but the verified result was ephemeral. Run 422 introduces a provider-neutral append-only receipt ledger and a separate monotonic anchor contract.

The ledger persists only the minimum metadata required to audit a signed assessment:

- exact repository, pull-request, base and head context;
- assessment, claim and evidence SHA-256 digests;
- registry revision and verification timestamp;
- the root-signed public reviewer trust-registry snapshot;
- each reviewer's ID, key ID, canonical timestamp, exact signed message and detached signature;
- sequence number, previous digest and record digest.

It does not persist claim prose, evidence IDs, reviewer rationales, chapter locators, EPUB content, provider payloads or spoiler-unlock data.

## Append-only hash chain

Each record is domain-separated and hashed over its complete canonical payload. Record N includes the digest of record N-1. The first record uses a fixed genesis digest.

The storage contract exposes only read() and append(expectedHead, serializedRecord). There is no update or delete method. An implementation must insert the immutable record and advance its local head atomically using generation, sequence and digest compare-and-swap.

The core validates the entire snapshot before every append. It rejects malformed records, gaps, reordering, changed payloads, stale generations and mismatched head digests. Re-appending the same assessment in the same exact PR context is idempotent.

## Separate anti-rollback anchor

A local hash chain alone cannot detect restoration of an older copy of the entire database. The second port therefore stores the latest sequence and digest in a separate rollback domain, preferably platform secure storage or a trusted remote monotonic checkpoint.

Append protocol:

1. Read and validate the local chain.
2. Require the external anchor to match the current local head (or both stores to be empty).
3. Re-verify the two detached signatures against the root-signed reviewer registry.
4. Append one immutable record with local compare-and-swap.
5. Advance the separate anchor with compare-and-swap.

If step 5 fails, the result is anchor-pending, never appended. The single unanchored tail can be recovered after restart by reconcileHoidEvidenceBalanceReceiptLedgerAnchor, which revalidates the stored reviewer signatures and signed message before advancing the anchor. More than one unanchored record, an anchor ahead of local storage, or a digest mismatch fails closed.

This is a two-store protocol, not a distributed atomic transaction. A crash between local append and anchor advancement is recoverable only for exactly one tail record. The coordinator does not silently repair larger gaps.

## Historical signature verification

The receipt includes the root-signed public trust-registry snapshot used during the original verification. This allows a recovery check to validate the signatures against the registry revision and verification timestamp recorded in the receipt, rather than silently substituting today's registry.

The host still supplies the trusted root public key and Ed25519 verification port. Private keys never enter this module. Root-key rotation requires an explicit root-key transition policy; it is not inferred.

## Authority boundary

A ledger receipt proves that two authorized reviewer keys signed the exact assessment message under the recorded repository and PR context. It does not prove that the interpretation is objectively true.

The ledger:

- does not resolve a disputed assessment;
- does not promote or approve a claim;
- never converts a theory into a fact;
- does not authorize an answer or provider request;
- does not change reading progress or book scope;
- does not unlock source evidence or spoiler dependencies;
- does not write the production knowledge catalogue.

Every result explicitly keeps provider egress, authorization, spoiler unlock and production authority at none.

## Current implementation boundary

Run 422 adds the domain contracts, append coordinator, hash-chain validation, anchor reconciliation, synthetic tests and CI. It does not yet wire a production Expo SQLite adapter or a platform secure-storage anchor into the application composition root. Those adapters are the next phase.

The test verifier is deterministic and synthetic; it validates message binding and state-machine behavior, not real Ed25519 cryptography. The existing WebCrypto adapter and RFC 8032 coverage remain responsible for actual cryptographic implementation.

## Validation

The dedicated workflow runs:

- receipt-ledger tests;
- Run 421 detached-signature tests;
- Run 420 evidence-balance tests;
- editorial trust-registry tests;
- exact-unit runtime regressions;
- strict TypeScript with ES2020 and DOM types;
- git diff --check against the exact Run 421 base.

## Source and spoiler policy

All fixtures are synthetic. No EPUB body, XHTML, quoted passage, chapter text, private locator or Cosmere factual claim is read or added. The private EPUB catalogue remains a source inventory only.
