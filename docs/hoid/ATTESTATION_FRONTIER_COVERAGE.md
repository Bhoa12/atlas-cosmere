# Attestation frontier coverage

This adapter closes the boundary between a verified external-source attestation and a reader's server-authoritative progress. It compares every affected scope by the exact tuple `(workId, editionId, manifestRevision)`; ordinals are compared only inside that tuple.

## Contract

`checkAttestationFrontierCoverage(verification, frontiers)` accepts the normalized result of `verifySourceClassification` and a bounded array of trusted reader frontiers. Each frontier contains `workId`, `editionId`, `manifestRevision` and the inclusive `maxUnitOrdinal` the reader has completed. Every scope must have an exact matching frontier and its affected ordinal must not exceed reader progress.

## Security invariants

- Missing, mismatched, duplicate or malformed frontiers deny coverage.
- A high ordinal in another edition or manifest never grants access.
- Sparse arrays, accessors, unexpected fields and hostile reflection failures fail closed.
- A verified spoiler-free source with no scopes can pass coverage.
- A spoiler-bearing source can pass coverage but returns `consentRequired: true`; this adapter never grants consent or publication permission.
- The caller must still check explicit per-request consent, source freshness and atomic progress-revision revalidation before release.

The frontiers must come from an authenticated server-side progress service, never from client input. This module compares metadata only and contains no copyrighted narrative text.

## Test

`node --test src/hoid/policy/attestation-frontier-coverage.test.mjs`
