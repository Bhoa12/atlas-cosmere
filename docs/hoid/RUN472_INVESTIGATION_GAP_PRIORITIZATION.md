# Run 472 — Investigation gap prioritization

## Purpose

Add a deterministic, provider-neutral prioritization layer above the metadata-only investigation coverage projection introduced in Run 471.

The planner accepts:
- a structurally validated HoidInvestigationCoverageResult carrying a one-way subject fingerprint;
- the current subject label, which is fingerprinted again and must match the coverage subject exactly;
- explicit, request-local reader interest weights for canonical domain/topic pairs;
- a bounded result limit.

It emits only ranked topic gaps. It does not generate narrative, infer Cosmere facts, select a book, invent chapter references, or claim that a topic has source support.

## Scoring

Each explicit interest receives a base score of weight multiplied by 100, where weight is an integer from 1 to 5.

A domain with no recorded topics receives a deterministic 20-point exploration bonus. Partially explored domains receive no bonus. Already recorded topics are excluded. A coverage projection for another subject is rejected. Ties are resolved by the canonical domain and topic order.

The score is an ordering heuristic, not a probability, confidence estimate, truth score, or evidence-quality measure.

## Mandatory downstream boundary

The result is marked as priority-only and requires evidence authorization.

A consumer MUST NOT display these items as factual or source-backed recommendations directly. Before presenting a recommendation or opening a narrative explanation, a downstream layer must independently:
1. resolve the selected subject and topic;
2. obtain reviewed original editorial claims or another trusted evidence result;
3. validate the exact source edition and chapter locator;
4. re-check current reading progress and book scope;
5. apply first-safe-appearance and evidence-unlock checks;
6. abstain when evidence is unavailable, ambiguous, or spoiler-locked.

A priority score cannot authorize evidence or override any anti-spoiler filter.

## Privacy and source policy

- Interest weights are request-local input; this module does not persist them.
- No subject label, work ID, chapter, citation, evidence ID, locator, question, answer, EPUB text, or provider payload is stored or returned.
- No provider SDK, network call, or external dependency is added.
- The module consumes only metadata produced by the existing coverage planner.
- Tests use synthetic progress metadata and the verified chapter-one manifest identity only; no EPUB passage is read or copied.

## Current editorial limitation

The production editorial registry is intentionally empty until original summaries and claims have been reviewed against accessible source material. Therefore this run can rank reader-selected research gaps, but it does not create source-backed narrative recommendations or populate Cosmere facts.

## Validation

The dedicated workflow runs:
- investigationCoverage.test.ts;
- investigationPrioritization.test.ts;
- strict TypeScript for the new planner and its transitive contracts;
- git diff --check.

No validation result is considered successful until GitHub Actions reports success for the final commit.
