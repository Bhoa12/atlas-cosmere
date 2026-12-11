# Narrative dependency policy

## Purpose

This policy validates dependencies already declared for a claim against explicit reader scopes for every referenced work. It is a deterministic authorization layer, not a lore extractor, spoiler classifier, or truth verifier.

## Contract

Each claim supplies a non-empty list of dependencies. Every dependency identifies a work, edition, manifest revision, maximum chapter required, relation identifier, and an approved review revision. Each reader scope independently identifies the same work/edition/manifest tuple, the completed chapter, and a monotonic progress revision.

Unknown works, missing dependencies, unreviewed relations, duplicate relation/work pairs, version drift, malformed scopes, and future-chapter requirements are denied.

## Security boundary

- Permissions never transfer between works.
- A relation is usable only when its review status is explicitly `approved`.
- Approval metadata is not proof of reviewer identity; production must authenticate review receipts separately.
- The result is a point-in-time decision. The release transaction must re-check every returned progress revision atomically before publication.
- This module does not infer dependencies. The semantic analyzer must provide a complete dependency set; incomplete analysis must abstain before calling this policy.
- No EPUB prose or copyrighted passages belong in this registry. Store identifiers, chapter coordinates, review metadata, and original summaries with provenance only.

## Test

Run with Node.js:

```sh
node --test src/hoid/core/narrativeDependencyPolicy.test.cjs
```
