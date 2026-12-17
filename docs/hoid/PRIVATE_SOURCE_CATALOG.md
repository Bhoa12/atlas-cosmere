# Hoid — private source catalog and provenance policy

Status: **declared inventory only; binary ingestion not verified**.

This document records the user's declared bibliography without copying, extracting, uploading, or paraphrasing protected book text. A title in this inventory is not proof that its EPUB bytes are currently mounted, readable, complete, or correctly identified. Runtime availability must be established by an ingestion report for the exact file.

## Declared private inventory

### cosmere.epub — 17 indexed works

1. El Imperio Final
2. El Pozo de la Ascensión
3. El Héroe de las Eras
4. Aleación de ley
5. Sombras de identidad
6. Brazales de Duelo
7. El metal perdido
8. El aliento de los dioses
9. Elantris
10. Arena blanca, volumen 1
11. Arena blanca, volumen 2
12. Arena blanca, volumen 3
13. Trenza del mar Esmeralda
14. Yumi y el pintor de pesadillas
15. El Hombre Iluminado
16. Islas de la ascuaoscura
17. Arcanum ilimitado

### Roshar EPUBs — 7 declared works

- Five principal novels (individual title-to-file mapping awaits inspection of the supplied EPUB manifests).
- Danzante del Filo.
- Esquirla del amanecer.

The inventory therefore contains 24 declared work entries. Do not silently add public books, samples, role-playing supplements, interviews, wikis, or fan transcripts to this private-source set.

## Required ingestion evidence

An ingestion job may mark a source as available only after it has:

1. Located the exact user-supplied file in an authorized private storage location.
2. Computed a cryptographic digest without uploading the file or its contents.
3. Parsed EPUB container metadata and navigation/reading-order structure.
4. Recorded the detected title, language, publisher/edition identifiers when present, and parser version.
5. Compared the detected identity with the declared inventory and flagged mismatches for review.
6. Produced a stable manifest revision and structural unit map.
7. Recorded warnings for missing navigation, malformed spine entries, duplicate identifiers, or inaccessible resources.

The report must not include full text, long excerpts, image assets, or embeddings. A failed or unavailable parse must remain `unverified`; it must never be represented as an empty book or a successful ingestion.

## Suggested metadata contract

A source manifest should contain only metadata and structural coordinates:

- `sourceId`: stable internal identifier.
- `declaredTitle`: user-declared display title.
- `detectedTitle`: title parsed from the EPUB, nullable until inspected.
- `editionId`: identifier for the exact edition; never infer equivalence across editions.
- `contentDigest`: digest of the private file, stored in the private catalog only.
- `manifestRevision`: immutable revision for the parsed structure.
- `ingestionStatus`: `declared`, `available`, `mismatch`, `failed`, or `unverified`.
- `units`: ordered structural units with opaque IDs, navigation labels, spine positions, and chapter ordinals when reliably derivable.
- `parserVersion` and `ingestedAt`: reproducibility metadata.

Chapter ordinals are edition-specific. A heading that resembles a chapter is not sufficient evidence of a chapter boundary. Preserve front matter, interludes, appendices, illustrations, and unnumbered sections as distinct structural units when the EPUB navigation/spine supports that distinction.

## Reading frontier and spoiler policy

Reader progress must bind to the exact tuple:

`(principalId, sourceId, editionId, manifestRevision, unitId)`

A chapter number alone is insufficient. It cannot safely distinguish editions, interludes, appendices, or unnumbered sections.

Authorization must use a server-authenticated progress snapshot. It must not accept a client-supplied frontier or a frontier derived from an LLM conversation. If a source unit cannot be ordered unambiguously relative to the frontier, fail closed for that evidence.

Cross-book explanations require an explicit dependency policy. A source from another work is not automatically safe merely because the user has completed the currently discussed book. External sources (author interviews, Arcanum/Word of Brandon, wikis, RPG supplements, adaptations, and news) require their own provenance and spoiler-scope classification and must never inherit the private book's permission.

Spoiler consent is separate from evidence coverage. Consent to discuss a later reveal must be explicit, scoped, and revocable; it does not change recorded reading progress.

## Privacy and copyright constraints

- Keep EPUB bytes in user-authorized private storage.
- Do not commit EPUBs, extracted passages, full chapter text, or text-derived embeddings to this repository.
- Store only the minimum metadata, structural coordinates, hashes, and original summaries supported by accessible evidence.
- Every summary must cite its source manifest revision and structural unit IDs.
- If the referenced passage cannot be resolved and authorized, state that it is unavailable; do not reconstruct it from memory or public fan sources.
- Public sample chapters are separate external sources, not proof of access to the user's private edition.

## Next implementation gate

Before enabling chapter-aware answers, provide a redacted ingestion report showing the 24 declared entries, exact-file detection status, edition identity, manifest revision, and structural parsing warnings. No source should become answerable merely because its title appears in this document.
