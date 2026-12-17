# Source Classification Attestation

## Purpose

A spoiler label is not sufficient evidence by itself. This contract binds a classification to an immutable source snapshot, an identified classifier/reviewer, a policy version and a bounded validity window.

## Required fields

- `sourceId`, `url`, `contentSha256`: exact source snapshot identity.
- `spoilerLevel`: `none`, `minor`, `moderate`, `major` or `unknown`.
- `scopes`: edition-manifest work identifiers and maximum affected unit ordinals.
- `classifier`: `{ kind: "automated" | "human", id, version }`.
- `policyVersion`: version of the classification policy.
- `classifiedAt`, `expiresAt`: canonical UTC ISO-8601 timestamps.

## Verification

`verifySourceClassification(attestation, expected, now)` is deterministic and performs no network access. It checks:

1. Exact source ID, URL and SHA-256 snapshot match.
2. Strict data-only records and dense bounded arrays.
3. Unique, non-negative work scopes.
4. Consistency between spoiler level and scope presence.
5. Canonical timestamps, no future issuance, expiry and a maximum 30-day validity.
6. Unknown classifications are always rejected.

A valid spoiler-bearing attestation returns `valid: true` but `allowed: false`. It only supplies verified scope metadata; the separate external-source gate must still check explicit user consent and reading frontiers. This module never grants spoiler consent.

## Security boundary and limitations

The verifier does not fetch or hash a URL, prove that a reviewer actually inspected the content, or establish that a classification is semantically correct. The ingestion layer must compute SHA-256 over a stable, sanitized snapshot and obtain the attestation from a trusted review service. Human identity and automated classifier provenance must be authenticated outside this pure contract.

No source body, copyrighted passage, private EPUB data, summary or embedding is stored here.
