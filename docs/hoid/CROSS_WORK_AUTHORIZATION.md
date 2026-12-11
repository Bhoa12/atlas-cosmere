# Cross-work authorization

This module composes already-issued per-work authorization receipts for a
multi-book question. It does not issue receipts, inspect EPUBs, establish
narrative truth, or detect semantic spoilers.

## Trust boundary

The public entry point snapshots its complete input before reading fields.
The snapshot rejects proxies, accessors, symbols, hidden properties, sparse
arrays, custom prototypes, cycles, non-finite numbers, and oversized input.
No caller-owned object is retained. The returned plan is deeply frozen.

## Contract

Call `authorizeCrossWorkEvidence({ requestedWorkIds, receipts })`.
Every requested work must have exactly one receipt with status
`authorized`, edition and manifest identifiers, a non-negative progress
revision, and at least one unique evidence identifier. Extra, missing,
duplicated, or malformed work scopes fail closed.

The returned plan contains identifiers and revisions only; it contains no
book text or summaries. A downstream publisher must revalidate every
progress revision atomically before publication. A successful plan is not
proof that cited evidence entails a generated claim or that a cross-book
connection is spoiler-free. Those require separate semantic and narrative
checks.

## Test

`node --test src/hoid/core/crossWorkAuthorization.test.cjs`

All fixtures are synthetic. No private EPUB content is copied or required.
