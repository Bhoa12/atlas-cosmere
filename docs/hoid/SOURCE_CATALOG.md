# Hoid source catalog (metadata only)

This catalog records the user-declared source inventory. It is not proof that any EPUB bytes were available, parsed, indexed, or semantically verified.

## Status semantics

- `declared-index`: title/source membership was supplied as bibliographic metadata.
- No chapter counts, chapter boundaries, quotations, summaries, plot facts, or evidence IDs are inferred.
- The five principal Roshar novels are represented as one collection with a declared member count of five. Their individual titles are intentionally omitted because they were not supplied in the verified inventory for this task.
- `createSourceCatalog` validates identifiers and provenance labels, rejects duplicates, and returns detached frozen records.

## Source handling

Only metadata is committed. Private EPUB files and their text are not copied, uploaded, or embedded. A future ingestion pipeline must separately record file fingerprints, parser/version metadata, edition identity, structural chapter maps, and verification state. It must not upgrade `declared-index` to `ingested` without inspecting the actual source bytes.

## Tests

Run:

```bash
node --test src/hoid/catalog/sourceCatalog.test.cjs
```
