# Run 400 — transitive editorial claim dependency gate

## Purpose

This change adds a provider-neutral, staging-only dependency graph for atomic editorial claims. It closes a gap that per-claim source thresholds cannot express by themselves: a claim may rely on another claim whose own evidence is not yet available to the reader.

The graph is metadata about editorial prerequisites. It does not contain claim statements, EPUB passages, locators, provider payloads, or reading progress.

## Contract

A dependency manifest contains exactly one entry for every claim in the supplied, integrity-validated draft batch:

- \`claimId\`: stable atomic-claim identifier.
- \`claimSha256\`: the exact \`integrity.claimSha256\` of that draft.
- \`dependsOnClaimIds\`: mandatory prerequisite claim IDs.
- \`review.status\`: fixed to \`pending-review\`.

The validator rejects:

- incomplete or duplicate node sets;
- unknown claims or dependencies;
- claim digest drift;
- self-dependencies and duplicate edges;
- malformed/accessor-bearing records and sparse arrays;
- graphs exceeding the node/edge limits;
- cycles.

Edges have strict AND semantics. There is no optional, best-effort, or OR dependency. A deterministic topological order places every prerequisite before its dependants. The graph fingerprint covers the canonical sorted node IDs, claim digests, and dependency edges.

## Progress evaluation

\`evaluateHoidEditorialClaimDependencyGraph\` delegates direct evidence thresholds to the existing \`evaluateHoidEditorialClaimDrafts\` cursor boundary, then propagates withheld state through the full transitive prerequisite closure.

A target is \`eligible-for-review\` only when:

1. every source/unlock requirement on the target claim is satisfied; and
2. every direct and transitive prerequisite is itself eligible for review.

The result reports only claim IDs, missing book/chapter requirements, blocked prerequisite IDs, and a graph fingerprint. It never returns claim text. The same cursor semantics remain in force: an open cursor at chapter N proves completion only through N-1; explicit work completion is handled by the existing progress projection.

## Authority boundary

This is **review eligibility**, not approval, answer authorization, or spoiler clearance.

- The graph and manifest remain \`pending-review\`.
- The evaluator always returns \`promotionAllowed: false\` and \`productionWritePerformed: false\`.
- A locally branded graph is required; a structurally copied object is rejected.
- The supplied claim batch must still validate and match every graph node digest at evaluation time.
- The production editorial registry remains unchanged and empty.
- Final promotion must continue to refresh authoritative progress and repeat exact source-document integrity, review receipt, trusted-host, and promotion checks.
- The graph currently covers one complete claim batch. Cross-batch references are rejected rather than guessed.

The dependency manifest is not yet wired into the production answer selector or signed promotion bundle. That integration must bind the graph fingerprint into the reviewed promotion artifact before any production use.

## Privacy and source handling

The module does not read EPUB bytes or send anything to a model/provider. Tests use synthetic assertion statements and existing chapter-manifest metadata/digests only. No copyrighted passage, XHTML, or full-text EPUB content is copied or uploaded.

A source digest establishes byte identity against the allowlist; it does not, by itself, prove editorial correctness or authenticate a reviewer.

## Validation

The dedicated workflow runs:

- the dependency graph suite;
- the existing atomic-claim draft suite;
- strict TypeScript checking for the new module and its direct test/claim contracts.

No result is considered successful until GitHub Actions reports success for the final branch HEAD.
