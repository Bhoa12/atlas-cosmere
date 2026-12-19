# Hoid synthetic vertical slice

This branch adds a dependency-free reference slice for the authorization-to-release boundary.

## Included
- Explicit allow/deny evidence decisions; unknown decisions fail closed.
- Receipt bound to reader, progress revision, work, edition, source digest and exact evidence IDs.
- Provider-neutral generation port. The provider receives only evidence listed in the receipt and no reader identifier.
- Release reference adapter that checks the exact progress revision and citation allow-list before storing.

## Important limits
- Fixtures are synthetic and contain no Cosmere narrative content.
- This is not a deployed backend, authentication implementation, EPUB importer, semantic spoiler detector, or production database adapter.
- The in-memory release adapter is process-local and synchronous for deterministic tests. It does not prove PostgreSQL transaction isolation, multi-process concurrency, rollback, or commit-uncertainty handling.
- Non-empty citations prove membership only, not that a citation semantically entails a claim. A separate claim-level entailment and spoiler review is required.
- The source digest is supplied by a trusted caller; production must calculate and verify it from inspected source metadata.

## Run
```sh
node --test packages/hoid-core/hoid-core.test.mjs
```

## Next production adapter
Implement a PostgreSQL release port that, in one transaction, locks/compares the reader progress row, verifies the receipt's evidence digest and revision, inserts the answer and citations, then commits. Add concurrent update/rewind, rollback and uncertain-commit integration tests against real PostgreSQL before claiming atomic publication.
