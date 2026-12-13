# Semantic Spoiler Gate

## Purpose
A provider-neutral, fail-closed publication gate. It accepts claim metadata, not
book passages. It is not a truth engine and does not itself understand narrative
semantics.

## Trust boundaries
- `readProgress`: authenticated server-side progress snapshot, revisioned per reader.
- `assessClaim`: trusted semantic assessor returning `supported` only when the
  claim is source-backed and `semanticRisk: none`. Unknown, indirect-spoiler,
  cross-work ambiguity, or assessor errors must deny publication.
- `verifyEvidence`: authoritative evidence-scope verifier. Must return literal
  `true`; truthy values are insufficient.

## Invariants
1. Every claim declares one work, inclusive chapter range and evidence IDs.
2. Progress is checked per work; no work may borrow another work's chapter.
3. All claims must pass. There is no partial-publication mode.
4. Progress revision is re-read before approval.
5. Malformed structures, unknown semantics and verifier failures fail closed.
6. No provider output is trusted as evidence merely because the provider generated it.

## Limitation
This gate enforces assessor outputs; it cannot independently detect paraphrased,
implicit or thematic spoilers. Production requires a separately evaluated semantic
assessor, curated spoiler annotations, adversarial tests and human-reviewed
golden cases. Do not treat this prototype as production-certified.

## Data policy
Store source identifiers, edition/manifest revisions and chapter locators. Do not
store or upload copyrighted book text. EPUB ingestion and the user's private files
were not available to this change.
