# Hoid bibliography catalogue contract

## Purpose

This catalogue records the titles declared by the user as present in two private EPUB bundles. It is a metadata inventory, not an ingestion result and not a content index.

## Source bundles

- `cosmere-epub`: 17 declared entries from `cosmere.epub`.
- `roshar-epubs`: five main Stormlight Archive novels, `Danzante del Filo`, and `Esquirla del amanecer`.

## Explicit availability contract

Every entry is marked:

- `sourceAvailability: declared_not_mounted`
- `metadataVerified: true`
- `contentImported: false`
- `chapterStructure: unknown`

These fields are deliberate. The runtime must not infer that a private file is available merely because its title is in the catalogue. Chapter numbers, chapter titles, summaries, page locations, and quotations must not be generated until the corresponding EPUB is actually mounted and parsed.

## Safety and copyright

Only bibliographic metadata and stable internal IDs are stored. No book text, long excerpts, copied chapter content, or unverified summaries belong in this catalogue. Future ingestion should extract structural metadata and create original, evidence-linked summaries while retaining source lineage.

## API

- `validateBibliographyCatalog()` rejects duplicate IDs, unknown source bundles, and false claims of content availability.
- `getBibliographyWork(id)` performs canonical ID lookup.
- `listDeclaredWorks(bundle?)` lists the declared metadata entries.

Run the contract tests with:

```bash
node --test packages/hoid-core/bibliography-catalog.test.mjs
```
