# Claim-to-evidence links

`claimEvidenceLinks.mjs` validates the structural relationship between generated claim identifiers and evidence identifiers before later answer assembly.

## Contract

- Every claim has a unique, non-empty `claimId`.
- Every claim references at least one evidence ID.
- Every referenced ID exists exactly once in the supplied evidence collection.
- Duplicate references and malformed/accessor-backed records fail closed.
- The result contains normalized identifier pairs only; it does not return evidence payloads.

## Security boundary

This is a structural gate only. It does **not** prove that an evidence record is authentic, that its content entails a claim, or that it passed the reader-progress / spoiler-scope gate. Callers must independently authenticate sources, authorize every evidence record against the current progress snapshot, and perform semantic support checking. A structurally valid link must never be treated as proof of truth.

## Test

`node --test src/hoid/core/claimEvidenceLinks.test.mjs`

Tests are synthetic and contain no Cosmere narrative content.
