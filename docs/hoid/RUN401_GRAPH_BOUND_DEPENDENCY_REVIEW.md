# Run 401 — graph-bound atomic claim dependency review

## Purpose

Run 400 introduced a staging-only dependency graph over atomic editorial claims. The graph correctly computes transitive prerequisites and reader-progress eligibility, but it was not yet represented in the editorial review packet workflow.

Run 401 adds a separate dependency-review overlay. It creates one review packet per atomic claim and binds each packet to:

- the exact Run 400 dependency-graph fingerprint;
- the exact atomic-claim digest;
- the existing atomic-claim review packet ID;
- the complete atomic-claim review-set fingerprint;
- the sorted prerequisite claim IDs.

A change to any claim, base claim packet or dependency edge changes the overlay packet IDs and manifest fingerprint.

## Review checklist

Each dependency packet starts with two unchecked criteria:

1. **Dependency completeness:** every required prerequisite is present and the dependency graph accurately represents the claim's assumptions.
2. **Spoiler ceiling:** the dependency edges do not allow a target claim to become review-eligible or reader-visible before all direct and transitive prerequisites are unlocked.

An approval receipt is accepted only when both criteria are true and the note-code list is exactly `no-issues`. A revision or rejection must identify the failed criteria using the closed codes `missing-prerequisite` and `spoiler-ceiling-issue`.

## Contracts

- `buildHoidEditorialClaimDependencyReviewPackets()` validates the complete atomic-claim batch and the Run 400 graph manifest, then builds deterministic dependency packets.
- `validateHoidEditorialClaimDependencyReviewManifest()` rebuilds the exact graph and base claim packet set before accepting a manifest.
- `validateHoidEditorialClaimDependencyReviewReceipt()` binds one receipt to the exact packet, graph fingerprint and claim digest.
- `validateHoidEditorialClaimDependencyReviewReceipts()` aggregates one receipt per packet and rejects unknown, duplicate, malformed or mismatched receipts.

The dependency packets contain identifiers, digests and prerequisite IDs only. They do not duplicate claim statements, source locators, EPUB text or XHTML. Reviewers inspect the corresponding existing atomic-claim packet through `claimReviewPacketId`.

## Authority boundary

This module is **structural editorial review only**:

- every packet and manifest remains `pending-review`;
- `promotionAllowed` and `productionWritePerformed` are always `false`;
- `reviewerId` is an identifier, not authentication;
- a complete receipt batch is not a trusted signature or a GitHub approval;
- the dependency overlay is not yet wired into the complete review kit, signed reviewer payload, protected promotion plan or production answer selector.

The next integration must bind the dependency-review manifest fingerprint into the existing Ed25519 reviewer-bound payload and the protected promotion plan. The host must still authenticate independent reviewers against the exact PR HEAD and reread authoritative progress before any promotion review. No auto-merge or production write is introduced here.

## Reader-progress boundary

Run 400's graph evaluator remains the reader-progress gate for staging claims: all direct and transitive prerequisites are mandatory (AND), and an open cursor at chapter N proves completion only through N-1.

Run 401 does not copy a reader's progress into editorial receipts. Editorial review is a separate concern from per-reader answer authorization. The production selector remains unchanged; the dependency graph is not claimed to be active in production.

## Validation

The dedicated workflow runs:

```sh
npx vitest run \
  src/hoid/editorialClaimDependencyReview.test.ts \
  src/hoid/editorialClaimDependencyGraph.test.ts \
  src/hoid/editorialClaimReviewPackets.test.ts \
  src/hoid/editorialClaimDrafts.test.ts

npx tsc --noEmit --strict --target ES2020 --module commonjs \
  --moduleResolution node --skipLibCheck \
  src/hoid/editorialClaimDependencyReview.ts \
  src/hoid/editorialClaimDependencyReview.test.ts \
  src/hoid/editorialClaimDependencyGraph.ts \
  src/hoid/editorialClaimDependencyGraph.test.ts \
  src/hoid/editorialClaimReviewPackets.ts \
  src/hoid/editorialClaimDrafts.ts
```

All test fixtures use synthetic assertions and already verified chapter metadata. They do not add Cosmere facts or claim that any additional EPUB passage was inspected.

## Copyright and source handling

Only original editorial assertions, bibliographic metadata, opaque source locators and cryptographic digests may be committed. No full EPUB, XHTML body, extracted passage or protected source text is copied or uploaded.
