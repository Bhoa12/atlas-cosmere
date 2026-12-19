# Hoid private bibliography catalog contract

## Purpose
Keep the user-declared Cosmere and Roshar bibliography available as a stable metadata catalogue without claiming that the private EPUB bytes have been opened, parsed, imported, or verified.

## Contract
`validateBibliographyCatalog(records)` accepts a bounded array of plain records containing only the required metadata fields:
- `id`: stable kebab-case work identifier;
- `title`: declared display title;
- `collection`: `cosmere` or `roshar` (future collections require an explicit schema change);
- `kind`: `novel`, `novella`, or `anthology`;
- `sourceStatus`: `declared_not_imported` or `metadata_verified`.

The validator rejects malformed, sparse, accessor-backed, duplicate, or unsupported records and returns frozen projections. It never evaluates getters.

## Safety boundary
A title in the supplied index is not evidence that the file is available. The initial catalogue must use `declared_not_imported`. Do not add chapter counts, chapter IDs, reading order, plot summaries, embeddings, or passage text until the corresponding private source has actually been made available and safely inspected. Do not copy or upload EPUB text.

## Integration
The catalog is descriptive metadata only. It does not authorize evidence or spoilers. The trusted progress service and canonical spoiler gate remain authoritative. Edition identity and chapter structure must be imported from actual source metadata in a separate reviewed process.

## Validation
Run:
`node --test packages/hoid-core/bibliography-catalog.test.mjs`
