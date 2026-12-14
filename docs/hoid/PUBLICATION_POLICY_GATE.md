# Hoid publication policy gate

Deterministic final authorization predicate; not a publisher, retriever, generator,
semantic entailment engine, or spoiler classifier.

## Invariants
- The progress revision at final authorization equals the revision used for retrieval and spoiler assessment.
- Retrieved evidence IDs exactly match the authorized evidence set.
- Every claim cites at least one authorized evidence ID.
- Spoiler assessment is explicitly safe and bound to the same revision.
- Missing, malformed, stale, or contradictory input fails closed.

Call evaluatePublication immediately before the publisher. The database publisher
must independently enforce the expected revision in the same transaction as the
publication write (conditional UPDATE / compare-and-swap). This gate alone does
not provide transaction isolation.

Evidence IDs should be opaque and scoped by work, edition, reading unit, and
source-manifest version. The module returns authorization metadata only, never
generated prose or protected source text.

Semantic entailment and spoiler assessment remain separate trusted components
and require adversarial evaluation. No private EPUB content is stored here.
