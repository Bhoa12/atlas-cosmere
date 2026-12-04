# Hoid IA Run 57 — answer-policy pipeline acceptance

## Purpose

Define integration acceptance criteria for the answer-policy pipeline on top of
`feat/hoid-answer-policy-pipeline-run56`. This document is a test contract, not
an assertion that the pipeline has passed these checks.

## Required ordering

1. Capture one trusted, immutable reading/progress snapshot and its revision.
2. Resolve the requested work and edition against the canonical catalog.
3. Build candidate claims with evidence references; do not treat provider prose as
   evidence or authorization.
4. Validate evidence identity and provenance.
5. Evaluate spoiler scope per claim and per work.
6. Reject or abstain on any unresolved claim before rendering.
7. Recheck the progress/policy revision at the atomic publication boundary.

No provider, retriever, formatter, or UI component may skip or override a stage.

## Acceptance cases

- Empty claim batch: abstain; never produce an implicit allow.
- Claim without evidence: abstain.
- Evidence from a different work, edition, or manifest revision: abstain.
- One disallowed claim in a multi-claim answer: reject the whole candidate unless
  that claim is removed and the remaining answer is re-evaluated from scratch.
- Cross-work explanation: independently authorize every work and every claim.
- Progress changes after evaluation: publication returns stale and exposes no
  partial narrative text.
- Unknown locator or unavailable source: abstain; do not substitute model memory.
- Provider timeout, malformed output, cancellation, or thrown exception: fail
  closed without leaking provider payloads or source text to logs.
- Reordered equivalent inputs: same decision and stable reason code.
- A successful policy decision is not editorial approval and does not promote
  knowledge into production.

## Test data and privacy

Use synthetic work IDs, editions, section coordinates, and evidence IDs only.
Do not place EPUB/XHTML bytes, passages, plot-derived fixtures, private paths, or
provider credentials in tests, logs, or this repository. The supplied bibliography
is catalog metadata; it does not prove that a passage is currently retrievable.

## Validation status

These criteria require executable tests and CI on the final head. Until those
checks run, do not claim compilation, test success, source access, or production
readiness.

## Isolation

This work is intended to remain on an isolated branch based on Run 56. Do not
merge automatically or retarget to `main`.