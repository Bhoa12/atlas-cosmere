# Canonical source catalog

## Purpose

This registry records only the bibliographic inventory explicitly declared by the reader. It is not a content index, a chapter map, a reading-order graph, or an evidence store.

## Current inventory

- `cosmere.epub`: 17 titles recorded from the reader-provided index.
- Roshar EPUB bundle: seven works declared in total. The two named entries are *Danzante del Filo* and *Esquirla del amanecer*. The five principal-novel titles remain unresolved in this environment and are deliberately not guessed.

## Provenance states

| Field | Meaning |
|---|---|
| `declared-from-user-index` | Title supplied in the reader's verified index; bytes not inspected here |
| `declared-by-title` | Title supplied by the reader |
| `partially-declared` | Bundle count known, some titles unresolved |
| `not-ingested` | No source bytes parsed by this runtime |
| `unverified` | No chapter map or evidence validation exists |

Catalog presence MUST NOT authorize retrieval, answer generation, or chapter access. A future ingestion pipeline must calculate a source fingerprint, preserve edition identity, parse navigation metadata, validate chapter boundaries, and register evidence separately.

## Copyright and data handling

Do not commit EPUB bytes, extracted book prose, or substantial copyrighted passages. Store only bibliographic metadata, structural reading metadata, and original summaries supported by accessible evidence.

## Fail-closed rule

Unknown titles, missing source bytes, unresolved chapter maps, or unverified evidence must result in abstention. The catalog deliberately exposes `isEvidenceReady` as false for every current entry.
