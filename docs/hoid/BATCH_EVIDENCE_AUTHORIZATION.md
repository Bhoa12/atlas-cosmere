# Batch evidence authorization

`authorizeEvidenceBatch` applies the edition- and manifest-bound progress gate to a bounded list of retrieval candidates.

## Contract

Input: `{ progress, candidates: [{ evidenceId, evidence }] }`.

- At most 500 candidates are accepted per call.
- Evidence IDs must be non-empty strings of at most 200 characters and unique within the batch.
- Each candidate is checked by `authorizeEvidenceByProgress`; scope and ordinal rules are not duplicated here.
- The result contains evidence IDs and denial reason codes only, never evidence text or metadata payloads.
- A malformed row, duplicate ID, oversized batch, accessor, or hostile object invalidates the entire batch.
- Valid candidates beyond progress are individually excluded and receive a reason code.

## Security boundary

This is a deterministic structural gate, not a source authenticator or semantic spoiler detector. The caller must obtain progress and evidence metadata from trusted adapters. Manifest authenticity, chapter-order correctness, cross-book chronology, factual entailment, and final-draft spoiler scanning remain separate responsibilities. An authorized ID does not itself authorize quoting or publishing its contents.

## Validation

Synthetic tests are provided in `authorizeEvidenceBatch.test.mjs`. They have not been executed as part of this change.
