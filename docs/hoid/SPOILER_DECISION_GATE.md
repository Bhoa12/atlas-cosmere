# Spoiler decision gate

This module combines explicit attestations from independent checks into a fail-closed release decision. It is deterministic and provider-neutral.

## Required attestations
- `progressCurrent`: progress snapshot is still current at release time.
- `provenanceVerified`: source and locator were verified by the source adapter.
- `boundaryAuthorized`: all evidence spans are within the authorized reading boundary.
- `spoilerAssessment`: independent detector result: `clear`, `detected`, or `indeterminate`.

Only all-positive attestations plus `clear` permit release. Missing, malformed, or indeterminate results abstain. A negative boundary or detected spoiler denies. Outputs contain only stable reason codes, never source text.

## Trust boundary
This is a decision combiner, not a detector or authenticator. The attestations must come from trusted components; a model's self-assessment is insufficient. The caller must invoke it immediately before publication and revalidate progress atomically where the persistence layer supports it. No EPUB text is required or stored.

## Tests
Run with Node's test runner: `node --test src/hoid/core/spoilerDecisionGate.test.mjs`.
