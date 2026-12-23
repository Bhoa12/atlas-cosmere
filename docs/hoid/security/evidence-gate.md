# Hoid evidence gate

## Purpose
This provider-independent policy boundary prevents retrieval results from entering an answer unless their provenance and reading boundary are explicit.

## Contract
An evidence record must provide `id`, `bookId`, `editionId`, non-negative integer `unitOrder`, `spoilerScope: book-local`, and `verification: source-backed`. The reader progress must identify the same book and edition and provide a non-negative `maxUnitOrder`.

Evidence at or before the recorded boundary is eligible. Evidence after it, from another book or edition, globally scoped, inferred, or missing provenance is rejected. Unknown states fail closed.

## Important semantics
- `maxUnitOrder` is an inclusive boundary supplied by the trusted progress service.
- Unit ordering must be generated from a validated edition-specific reading manifest; it must not be inferred from filenames.
- Cross-book knowledge is rejected by this initial policy, even if a human might consider it harmless.
- Eligibility is not proof of factual correctness. Source citation and answer-level validation remain mandatory.
- This module contains no provider SDK, network access, persistence, or copyrighted narrative text.

## Integration
Call `filterEvidence(items, progress)` after retrieval and before prompt construction. Never pass rejected evidence to an LLM provider. Persist rejection reasons as audit metadata, not as narrative content.

## Test
Run: `node --test packages/hoid-core/evidence-gate.test.mjs`
