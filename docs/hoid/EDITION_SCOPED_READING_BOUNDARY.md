# Hoid edition-scoped reading boundary

## Purpose
Represent trusted reading progress in a way that cannot be confused across works or EPUB editions. A unit ordinal is never globally meaningful: unit 12 in one translation or EPUB edition is not unit 12 in another.

## Contract
A server-loaded snapshot contains exactly:
- `subjectId`: authenticated reader identity;
- `workId`: canonical catalogue work identifier;
- `editionId`: immutable identifier for the actual imported edition;
- `revision`: opaque progress revision, changed on every progress mutation;
- `completedUnit`: highest fully completed structural unit;
- `unitCount`: total structural units for this edition.

The validator rejects unknown fields, accessors, non-plain objects, invalid identifiers, unsafe integers and impossible boundaries. It returns a frozen projection.

## Security composition
This is a contract primitive, not authentication or a complete spoiler gate. The production request path must:
1. Authenticate the reader server-side.
2. Load this snapshot from trusted storage.
3. Resolve source locators against the exact `workId` and `editionId`.
4. Apply source lineage, publication and quarantine policy before retrieval.
5. Verify every claim against authorized evidence.
6. Reload the snapshot immediately before release and require `sameReadingBoundary`.
7. Persist atomically with the same revision using the PostgreSQL publication transaction.

If progress advances during generation, the old answer must be discarded and regenerated or withheld. Never accept reader identity, edition, completed unit, revision, spoiler flags, or source permissions from the client or model.

## EPUB and copyright boundary
The module stores no EPUB bytes, passages, chapter titles, summaries, embeddings or file paths. The current private bibliography remains metadata-only and `declared_not_imported`; real unit counts and edition IDs must come from an actual source inspection, not assumptions.

## Validation
`node --test packages/hoid-core/reading-boundary-contract.test.mjs`
