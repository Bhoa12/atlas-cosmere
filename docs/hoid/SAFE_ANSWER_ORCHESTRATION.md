# Safe answer orchestration

## Purpose

`safeAnswerOrchestrator.cjs` defines a provider-neutral publication boundary. It coordinates adapters but does not parse EPUBs, persist reader state, or call a model vendor.

## Required adapters

- `getProgress()`: authoritative progress snapshot with work, edition, completed chapter and monotonic revision.
- `retrieve({ question, progress })`: candidate evidence. Each candidate must identify its work, edition, chapter interval, stable evidence ID, verified locator, `retrievable` status and content.
- `generate(...)`: provider adapter returning answer text and evidence IDs used as citations.
- `classifySpoilers(...)`: independent conservative review. Only an explicit `{ safe: true }` permits continuation.

## Publication invariants

1. Evidence must belong to the exact work and edition in the progress snapshot.
2. The complete evidence chapter interval must be at or before `completedThrough`.
3. Unverified, declared-only, missing, malformed or cross-work evidence is excluded.
4. Every citation ID must refer to evidence authorized in this request.
5. Missing, uncertain, negative or failing spoiler review blocks publication.
6. Progress is fetched again after generation and spoiler review. Any revision or scope change blocks stale output.
7. Dependency exceptions fail closed. No partial answer is returned.

## Important limitation

This is a structural safety gate, not a semantic spoiler detector. The quality of spoiler classification remains the responsibility of an independently evaluated adapter. Production use should combine deterministic chapter-boundary checks, entity/event spoiler metadata where available, adversarial tests, and human-reviewed evaluation sets. Never interpret `safe: true` from the generator itself as a valid review.

## Privacy

The module does not log or persist evidence. Production adapters must keep private EPUB content local where possible, avoid sending full passages to external providers without explicit authorization, and never commit book text or generated chapter extracts to the repository.

## Tests

Run with Node.js:

```bash
node --test src/hoid/pipeline/safeAnswerOrchestrator.test.cjs
```

All test fixtures are synthetic and are not excerpts from the private books.
