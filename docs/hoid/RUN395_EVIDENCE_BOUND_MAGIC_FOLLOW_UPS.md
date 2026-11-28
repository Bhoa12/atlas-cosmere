# Run 395 — evidence-bound magic-system follow-up questions

## Purpose

Extend the existing conversational follow-up contract to magic-system explanations without adding a second answer path or relaxing spoiler controls.

## Behavior

- The magic-system adapter derives at most three follow-up candidates from independently reviewed facet annotations already selected into the current answer.
- Candidate topics are ordered deterministically by the closed facet taxonomy.
- Each candidate uses only display citations from the matching segment(s) of that same answer.
- A candidate with no citations or more than the turn-envelope citation limit is omitted rather than truncated.
- The investigation session suppresses a facet already completed for the same subject fingerprint, progress revision/fingerprint, and exact book scope.
- The atomic turn envelope accepts character-evolution dimensions only on character-evolution answers and magic facets only on magic-system answers.
- HoidScreen renders the suggestions through the existing accessible follow-up controls. Selecting a suggestion prepares the composer; it does not submit a request.

## Spoiler and evidence guarantees

1. Suggestions are generated only from reviewed, unlocked facts already present in the answer.
2. Every suggestion citation must be present in the same answer envelope.
3. The normal send path remains responsible for current-progress refresh, scope validation, evidence authorization and final presentation.
4. No suggestion stores or exposes evidence IDs, EPUB locators, unlock thresholds, provider payloads or source text.
5. The planner adds no narrative claims. It emits only generic questions asking about an already-visible facet.
6. If progress changes, the existing conversation-turn freshness and history invalidation paths remove or reject stale suggestions.

## Production data boundary

HOID_MAGIC_SYSTEM_FACT_ANNOTATIONS remains empty until original, chapter-scoped facts have been independently reviewed and promoted. Therefore this feature does not create real Cosmere follow-ups in production yet. Synthetic tests validate the mechanics only; they are not Cosmere facts.

No private EPUB text, XHTML, metadata beyond the existing catalogue, or copyrighted passage is copied or uploaded.

## Validation

The dedicated workflow runs:
- magic-system explanation tests;
- atomic turn-envelope tests;
- investigation-session filtering tests;
- strict TypeScript checks for the adapter, screen integration and all affected contracts.

A run is considered validated only when GitHub Actions reports success for the final branch HEAD.
