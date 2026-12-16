# Private source catalog

## Purpose

This is a metadata-only inventory of user-declared private EPUB sources. It is not an ingestion manifest and does not prove that EPUB bytes, chapter text, or extracted navigation are present in this runtime.

## Safety boundary

The catalog accepts only identifiers, verified or explicitly unverified display titles, format, declared ingestion state, and a hard `contentAvailable: false` marker. It rejects excerpts, summaries, filesystem paths, embeddings, and arbitrary extra fields. Narrative extraction belongs to a separately authorized local ingestion pipeline and must never be committed to this repository.

## Provenance states

- `declared`: supplied as an inventory item by the user; no file inspection implied.
- `metadata_verified`: title/edition/navigation metadata inspected from an accessible source.
- `ingested`: content processed by an authorized local pipeline. This state is reserved and must not be assigned merely from a remembered inventory.

Title status is independent: `verified` requires a title; `unverified` requires a null title. Roshar's five main-novel filenames/titles are intentionally left unresolved until their EPUB metadata is accessible.

## User-declared inventory

The Cosmere EPUB inventory contains these 17 titles: El Imperio Final; El Pozo de la Ascensión; El Héroe de las Eras; Aleación de ley; Sombras de identidad; Brazales de Duelo; El metal perdido; El aliento de los dioses; Elantris; Arena blanca vol. 1; Arena blanca vol. 2; Arena blanca vol. 3; Trenza del mar Esmeralda; Yumi y el pintor de pesadillas; El Hombre Iluminado; Islas de la ascuaoscura; Arcanum ilimitado.

The Roshar inventory contains five main novels plus Danzante del Filo and Esquirla del amanecer. Only the latter two titles are specified here; the five main-novel titles remain unverified in this catalog until source metadata can be read.

## Non-goals

This module does not parse EPUB, infer reading order, resolve chapter boundaries, authorize evidence, or generate summaries. It deliberately stores no narrative text and makes no claim that private files are currently mounted or accessible.
