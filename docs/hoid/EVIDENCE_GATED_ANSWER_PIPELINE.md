# Evidence-gated answer pipeline

## Trust boundary

Model output is untrusted data. A provider cannot authorize its own claims, define spoiler boundaries, or mark its own citations as verified. The host supplies two independent ports:

- `authorizeDependency(dependency, context)`: checks work, edition, manifest revision and chapter against authoritative reader progress.
- `verifyClaimEvidence(claim)`: verifies that each cited source supports the claim using trusted, locally indexed material.

The gate publishes the answer only if every claim passes. It rejects the entire candidate rather than returning a potentially misleading partial answer.

## Publication protocol

1. Load an authenticated, server-authoritative progress snapshot.
2. Generate a candidate through any provider adapter.
3. Require claim-level dependencies and source evidence.
4. Authorize every dependency.
5. Verify every claim against evidence independently of the provider.
6. Recheck the progress revision immediately before publication.
7. Publish only on complete success; otherwise return a denial code and no answer.

The `isCurrent` callback must perform an authoritative revision check. For a distributed deployment, publication should be coupled to a transaction or equivalent compare-and-swap boundary; an in-process check alone cannot eliminate a cross-process race.

## Limitations

This module is a publication gate, not a semantic entailment engine. Production must implement `verifyClaimEvidence` using trusted evidence extraction and human-reviewed summaries/metadata. It must not be a model self-attestation. EPUB text remains private; store only permitted metadata, reading structure, and original supported summaries. If source passages are unavailable, evidence verification must return false.

## Test

```bash
node --test src/hoid/safety/evidenceGatedAnswer.test.cjs
```
