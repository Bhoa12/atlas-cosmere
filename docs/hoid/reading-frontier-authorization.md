# Reading frontier authorization

Status: executable metadata-only policy; provider-neutral.

## Contract

The reader frontier is bound to a work, an exact edition, an immutable chapter-manifest revision, a maximum readable unit ordinal, and a progress revision. Evidence is admissible only when all identities match, the source is admitted, its provenance is usable, and its unit ordinal is at or before the frontier.

Ordinals are assigned by the trusted EPUB manifest normalizer. They are not inferred from chapter labels, which may be duplicated, localized, or absent.

## Release race

Retrieval authorization is a preflight decision, not a publication guarantee. If progress or the manifest changes while a provider is generating an answer, the answer must be discarded and regenerated against a fresh snapshot. The persistence adapter must repeat the revision comparison inside the same transaction that stores/releases the answer.

## Provider boundary

Provider adapters receive only authorized evidence handles and minimal provenance metadata. They do not receive unrestricted EPUB records, raw source text, quarantined records, or evidence beyond the frontier. This module deliberately does not implement a provider, database, EPUB parser, authentication, or semantic truth assessment.

## Failure codes

- `INVALID_FRONTIER`, `INVALID_EVIDENCE`, `INVALID_FRONTIER_VERSION`
- `INVALID_UNIT_ORDINAL`, `WORK_MISMATCH`, `EDITION_MISMATCH`
- `MANIFEST_MISMATCH`, `SOURCE_NOT_ADMITTED`, `PROVENANCE_NOT_USABLE`
- `BEYOND_READING_FRONTIER`, `INVALID_RELEASE_SNAPSHOT`, `SNAPSHOT_CHANGED`

## Verification

Run the dependency-free contract tests with Node.js:

```sh
node --test src/hoid/reading-frontier.test.mjs
```

These tests verify deterministic metadata policy only. They do not establish EPUB parsing correctness, database transaction isolation, authentication, or semantic spoiler detection.
