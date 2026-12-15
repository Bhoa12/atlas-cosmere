# Hoid runtime conformance gate

This module is a provider-neutral orchestration reference, not a production service.

## Required ports

1. `readProgress(userId, workId)`: authoritative server-side progress snapshot.
2. `retrieveEvidence({question, scope})`: evidence constrained to the exact work, edition, manifest and maximum completed chapter.
3. `generateDraft(...)`: provider adapter; it has no authority to publish.
4. `reviewClaims(...)`: independent semantic review, returning one supported/no-spoiler decision per claim and the exact payload digest.
5. `publishAtomically(...)`: database adapter that MUST compare the expected progress revision and persist response plus receipt in one transaction.

## Fail-closed sequence

Progress → scoped evidence → draft → per-claim semantic review → second progress read → atomic compare-and-swap publication.

Any missing, malformed, out-of-scope or stale result abstains. A provider response is never returned as published before the publication port confirms commit.

## Security boundary and limitations

- The gate checks evidence metadata scope; the retrieval adapter must verify evidence bytes and provenance.
- The reviewer is an injected port. This module does not prove reviewer independence or semantic accuracy.
- SHA-256 binds the structured claims and evidence IDs, not the underlying source bytes. Evidence records must carry immutable content digests in the production repository.
- The second progress read narrows the race window; only the database CAS in `publishAtomically` closes it.
- Do not pass private EPUB text to a provider unless the product's source-access policy explicitly permits it. Store original metadata, navigation and independently authored summaries.

Run tests with: `node --test src/hoid/runtime/createHoidRuntime.test.cjs`.
