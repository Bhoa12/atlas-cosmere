# Hoid private-source catalogue (metadata only)

## Purpose

This catalogue records the bibliography supplied by the user. It is not evidence that any EPUB bytes or passage are mounted, parsed, or searchable. Retrieval must independently report availability and exact edition/locator before an answer can cite a source.

## Handling rules

- Store bibliographic metadata and verified structural locators only.
- Do not commit EPUBs, extracted passages, full-text indexes, or source-derived plot summaries.
- Treat a supplied title as `catalogued`, not `available`.
- A source may be used only when a runtime source adapter confirms access and returns a stable source/edition identifier plus a verified locator.
- If access, edition, or locator is uncertain, abstain rather than infer or claim consultation.
- Keep spoiler authorization separate from catalogue membership and retrieval.

## Supplied Cosmere EPUB index

The user reports that `cosmere.epub` has a verified index containing:

- El Imperio Final
- El Pozo de la Ascensión
- El Héroe de las Eras
- Aleación de ley
- Sombras de identidad
- Brazales de Duelo
- El metal perdido
- El aliento de los dioses
- Elantris
- Arena blanca, volúmenes 1–3
- Trenza del mar Esmeralda
- Yumi y el pintor de pesadillas
- El Hombre Iluminado
- Islas de la ascuaoscura
- Arcanum ilimitado

This is user-provided catalogue metadata, not a claim that the file is available in this repository or runtime.

## Supplied Roshar EPUBs

The user reports separate EPUBs containing the five main Roshar novels, Danzante del Filo, and Esquirla del amanecer.

The five main novels are intentionally recorded as an unresolved set until their exact titles and edition metadata are verified from the supplied files. Do not fill this gap from model memory.

## Minimal runtime record

A future adapter may expose records with these fields (all metadata; no passage text):

- `workId`: stable internal identifier
- `title`: verified title
- `sourceId`: opaque source identifier
- `editionId`: verified edition identifier
- `availability`: one of `unavailable`, `metadata_only`, `indexed`, `readable`
- `structureRevision`: revision of a verified chapter/section map, if present
- `locatorCoverage`: explicit coverage status; never assume complete coverage

Unknown values must remain unknown/null. Do not equate `indexed` with `readable`, and do not treat any availability value as spoiler authorization.

## Acceptance checks

1. A catalogue-only record cannot enter evidence retrieval as a passage.
2. Missing or unknown edition/structure metadata produces abstention for chapter-sensitive questions.
3. No adapter may claim a passage was consulted without returning a successful read result and locator.
4. Logs contain identifiers/statuses only, not copyrighted passage text.
5. The user-provided bibliography can be updated without changing authorization policy.
