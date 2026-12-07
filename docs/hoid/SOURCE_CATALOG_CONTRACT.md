# Hoid source catalog contract

## Purpose

The catalog is a metadata registry, not a content store. It identifies private EPUB containers and the works they may support. An entry does not imply that the EPUB is mounted, readable, parsed, or suitable evidence for a particular claim.

## Required safety rules

- Resolve opaque `containerId` values only through a local source adapter. Never expose filesystem paths or private source URLs to a model/provider.
- `indexStatus: verified` means only that the work's index/title was verified. It does **not** certify chapter mapping, passage availability, factual correctness, or spoiler-safe ordering.
- Evidence retrieval must separately report source verification, edition, unit locator, and content availability. Unknown values fail closed.
- Do not persist or export full copyrighted passages. Store bibliographic metadata, structural locators, and original summaries only; summaries require evidence provenance and spoiler authorization.
- A missing or inaccessible passage must produce abstention, not model-memory substitution or a claim that the source was consulted.
- Catalog order is not a publication order, reading order, or cross-work spoiler dependency graph.

## User-supplied catalog inventory

The verified index reported for `cosmere.epub` contains:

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

The user also reports private Roshar EPUBs for five main novels, `Danzante del Filo`, and `Esquirla del amanecer`. The five novels are intentionally represented as unresolved catalog entries until their exact titles/editions are verified from the supplied index; do not infer them from memory.

This inventory records the user's supplied metadata only. It does not assert that any EPUB content was accessed during this change.

## Schema

Each catalog record must conform to `src/hoid/catalog/sourceCatalog.schema.json`. Keep source IDs opaque and stable; never use title text as an authorization key. `workId`, edition, index verification, unit-map verification, and content availability are distinct dimensions.

## Integration sequence

1. Catalog adapter resolves an opaque source handle.
2. Source verifier establishes the exact source/edition and availability.
3. Structural mapper resolves a stable unit locator (book/chapter or equivalent).
4. Progress and cross-work spoiler policies authorize that locator.
5. Retrieval returns bounded evidence metadata and content to the isolated verifier.
6. Only original, supported response material may pass answer validation and atomic publication.

The catalog alone grants no permission to retrieve or cite content.
