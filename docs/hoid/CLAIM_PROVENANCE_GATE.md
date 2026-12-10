# Claim provenance gate

## Purpose

The claim provenance gate is a deterministic boundary between provider output and later factual/spoiler review. It ensures every emitted claim references one or more evidence identifiers already authorized by the upstream reading-scope policy.

## Contract

`validateClaimProvenance(response, authorizedEvidenceIds)` accepts:

- `response.answer`: non-empty string, at most 20,000 characters.
- `response.claims`: 1–100 claim records.
- Each claim has exactly `id`, `text`, and `evidenceIds`.
- Claim text is non-empty and at most 5,000 characters.
- Each claim cites 1–20 distinct evidence identifiers.
- Every cited identifier must occur in the upstream authorization set.

Unknown fields, malformed records, duplicate identifiers, empty evidence lists, and unauthorized citations fail closed.

## Security boundary

This module does **not** establish that evidence semantically entails a claim, nor does it independently classify spoilers. The authorization set must be produced by the trusted evidence-scope layer for the exact reader session, work, edition, and manifest revision. A separate semantic verifier and spoiler reviewer remain mandatory before publication.

The provider cannot expand the authorization set. The caller must pass only evidence identifiers approved for the active request.

## Test

```bash
node --test src/hoid/policy/claimProvenanceGate.test.cjs
```

No book text, EPUB payload, or copyrighted passage belongs in this module or its fixtures.
