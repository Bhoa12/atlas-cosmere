# Semantic review binding

## Purpose

Bind an independent semantic spoiler review to the exact claim payload, authorized evidence set, and reader position that will be published. A positive review for an earlier draft or a different progress revision must not be reusable.

## Contract

- `createReviewChallenge(input)` produces SHA-256 fingerprints for canonical JSON claims and the reading scope.
- `verifyReviewReceipt(input)` requires a positive status, matching fingerprints, and exact one-to-one claim coverage.
- The reading scope includes work, edition, manifest revision, progress revision, and last completed chapter.
- Authorized evidence identifiers are validated, unique, and sorted before fingerprinting.

## Security boundary

This module prevents accidental or malicious reuse of a review receipt across changed claims, evidence, or reading progress. It does **not** authenticate who issued the receipt and does not itself detect spoilers. Production integration must authenticate the reviewer through a trusted provider adapter, preserve the receipt provenance, and still apply the independent spoiler gate and atomic publication check.

Only metadata, identifiers, and hashes belong in these receipts. Never put EPUB passages or copyrighted book text in Git history.

## Test

Run:

```bash
node --test src/hoid/core/semanticReviewBinding.test.cjs
```
