# Cross-work authorization

This module composes already-issued per-work authorization receipts for a
multi-book question. It does not issue receipts, inspect EPUBs, establish
narrative truth, or detect semantic spoilers.

## Contract

Call `authorizeCrossWorkEvidence({ requestedWorkIds, receipts })`.
Every requested work must have exactly one receipt with status
`authorized`, edition and manifest identifiers, a non-negative progress
revision, and at least one evidence identifier. Extra, missing, duplicated,
or malformed work scopes fail closed.

The returned plan contains identifiers and revisions only; it contains no
book text or summaries. A downstream publisher must revalidate every
progress revision atomically before publication. A successful plan is not
proof that cited evidence entails a generated claim or that a cross-book
connection is spoiler-free. Those require separate semantic and narrative
checks.

## Test

`node --test src/hoid/core/crossWorkAuthorization.test.cjs`

All fixtures are synthetic. No private EPUB content is copied or required.
