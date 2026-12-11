# Unified answer-safety pipeline

## Purpose

This module composes three existing security boundaries without coupling Hoid to
an LLM vendor, database, EPUB parser, or UI:

1. `readingPolicy.cjs` authorizes every retrieved evidence item against the
   active work, edition, manifest revision, and completed chapter.
2. `semanticReviewBinding.cjs` verifies that the reviewer receipt refers to
   the exact claims, evidence IDs, and progress snapshot.
3. `spoilerGate.cjs` requires explicit semantic approval covering every claim.

## Contract

Call `evaluateAnswerSafety(input)` with:

- `progress`: the exact reader progress snapshot;
- `evidence`: all evidence returned by retrieval, not merely the subset cited;
- `grants`: explicit, independently versioned cross-work grants (optional);
- `claims`: exact claim objects that will be rendered;
- `authorizedEvidenceIds`: the complete evidence ID set assessed by the reviewer;
- `reviewReceipt`: a pass receipt containing claim/scope SHA-256 digests and
  complete `reviewedClaimIds`.

The pipeline rejects the whole answer if retrieval includes any unauthorized
item. It does not silently discard future-chapter evidence and continue.

## Important boundaries

- This is a deterministic composition layer, not a semantic spoiler detector.
  The semantic reviewer remains an injected, independently operated component.
- A digest binds data but does not authenticate the reviewer. Production must
  verify reviewer identity/provenance and protect receipt issuance.
- The progress snapshot must be revalidated at the publication boundary. This
  module alone does not provide transactional publication or close the race
  between evaluation and storage.
- The caller must ensure the reviewed claim payload is exactly the payload
  rendered to the reader; do not transform claims after this check.
- No EPUB text is embedded. Only synthetic identifiers appear in tests.

## Local validation

```bash
node --test src/hoid/core/answerSafetyPipeline.test.cjs
```
