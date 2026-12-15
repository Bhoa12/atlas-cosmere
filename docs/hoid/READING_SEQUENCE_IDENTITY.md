# Reading sequence identity

This module turns an already-verified, normalized EPUB package manifest and spine into immutable reading-unit records.

## Scope

- Preserves spine order as an ordinal; it does not infer chapter numbering.
- Uses navigation labels only when an exact href match exists.
- Creates deterministic IDs scoped to work, edition, verified manifest digest, spine ordinal and manifest item ID.
- Keeps every record metadata-only. It does not read or retain XHTML text.
- Rejects duplicate IDs, unresolved spine references, unsafe package-relative paths, accessor properties and non-XHTML spine resources.

## Identity lifecycle

A change of edition or verified manifest digest intentionally changes unit IDs. Consumers must treat a manifest change as a new reading-structure version and must not silently remap reader progress. A future migration layer may propose mappings, but must require explicit, auditable confirmation.

## Important limitations

This is a pure normalizer, not an EPUB parser or ZIP extractor. Its input must come from the separately validated package parser. It does not establish that a source file exists, that its bytes match a digest, or that a navigation label semantically identifies a chapter. Unknown units remain `reading-unit`; no narrative assumptions are made.

Run tests with:

```sh
node --test src/hoid/ingestion/readingSequenceIdentity.test.cjs
```
