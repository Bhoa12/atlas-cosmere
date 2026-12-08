# Claim support gate

This provider-neutral gate is a release-time structural check over claim assessments.

## Contract

Each factual claim must have exactly one assessment, bound to the exact evidence IDs already linked to that claim. The assessment must include a non-empty assessor identifier and rubric version. Only `supported` permits release. `contradicted`, `insufficient`, missing, malformed, duplicate, or mismatched assessments fail closed.

## Trust boundary

This module does **not** evaluate semantic entailment, authenticate an assessor, establish source provenance, or authorize spoilers. The assessment producer must be independently trusted and must itself consume only authenticated, rights-compliant, progress-authorized evidence. The spoiler gate remains separate and mandatory. Do not treat a model's self-assessment as proof.

The gate deliberately returns only an allow/deny decision and reason, not source text. It contains hostile inspection exceptions as denial.

## Test

`node --test src/hoid/core/claimSupportGate.test.mjs`

Tests are synthetic and contain no Cosmere narrative content.
