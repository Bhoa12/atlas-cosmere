# Semantic claim-support gate

## Purpose
This gate closes a gap left by structural citation checks: a citation may be authorized and correctly attached to a claim while still failing to entail that claim.

## Contract
`validateClaimSupport({ claims, evidenceById, context, verifier })`:
- requires non-empty claims and exact work, edition and progress revision;
- rejects duplicate claim/evidence IDs and missing references;
- requires every evidence item to be server-authorized for the same work, edition and progress revision;
- delegates entailment to an injected `verifier.verifyClaim` port;
- accepts only an explicit `supported` decision that accounts for the exact evidence-ID set;
- denies on ambiguity, insufficiency, contradiction, malformed output or verifier failure.

## Trust boundaries
The verifier must be independent of the text-generation call and configured server-side. The generator cannot self-certify its claims. This module checks the verifier's structured decision but does not prove that the verifier itself is correct; production requires evaluator calibration, adversarial test sets, audit logs and human review for high-risk claims.

## Spoiler boundary
The gate does not grant spoiler permission. Evidence must already have passed the canonical work/edition/progress/dependency authorization gates. Revalidate the reader progress revision atomically at publication.

## Data handling
Tests use synthetic statements and identifiers only. Do not commit EPUB prose, long quotations, extracted chapter text or embeddings. Private EPUBs remain a metadata catalogue until their actual bytes are securely available and structurally inspected.

## Validation
`node --test packages/hoid-core/claim-support-gate.test.mjs`
