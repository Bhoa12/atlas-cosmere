# Hoid fail-closed spoiler gate

## Purpose

This module is a provider-neutral publication boundary. It accepts only claims
whose evidence identifiers are already authorized by the reading policy and
whose complete claim set has received an explicit semantic-review pass.

## Contract

`evaluateSpoilerGate({ claims, authorizedEvidenceIds, semanticReview })`

- Every claim has a unique ID and at least one evidence ID.
- Every evidence ID must occur exactly once in the authorized evidence set.
- Semantic review must have status `pass`.
- The reviewer must enumerate every claim exactly once; partial coverage fails.
- Missing, malformed, unknown, or failed review data is denied.

## Security boundary

This module does **not** implement semantic understanding and does not prove that
a reviewer is correct. The semantic reviewer is a separate adapter and must be
configured to evaluate the reader's book, edition, chapter and cross-book
permissions. The gate ensures that absence, failure or incomplete coverage
cannot silently become approval.

Do not pass raw EPUB text into this contract or commit private source material.
Store only stable source/evidence identifiers and original, supported summaries.
