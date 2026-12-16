# Claim-to-evidence authorization orchestration

This module composes the chapter-scoped evidence gate with the claim/evidence shape used by Hoid. It is provider-neutral and accepts metadata only.

## Contract

- Every claim has a unique ID, a kind (fact, inference, hypothesis) and one or more evidence IDs.
- Every referenced evidence record must exist exactly once.
- Facts require at least one evidence record. Inferences and hypotheses require at least two distinct records.
- Every source unit of every evidence record must pass the chapter/edition progress gate.
- The whole set is rejected if one claim fails, an evidence record is unused, or identifiers are ambiguous.
- Successful output is a minimal receipt containing claim and evidence IDs only.

## Trust boundary

The caller MUST load progress from an authenticated, server-authoritative source. This pure function does not authenticate a user, verify a signature, discover omitted semantic dependencies, or make a model-generated claim true. The semantic entailment/review stage remains mandatory. Revalidate the authoritative progress revision atomically at final publication.

## Privacy

No book text, excerpts, summaries, embeddings, prompts or narrative facts are accepted or emitted. Evidence records contain source identifiers and chapter ordinals only. Private EPUBs remain outside Git.

## Test

Run with Node.js 22:

node --test src/hoid/security/evidence-spoiler-gate.test.mjs src/hoid/security/claim-evidence-authorization.test.mjs
