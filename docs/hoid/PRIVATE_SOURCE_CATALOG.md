# Hoid IA — private source catalog

## Purpose and trust boundary

This is a **metadata-only catalog** of the private reading sources reported by the user. It records bibliographic scope, not source availability or content verification.

- The reported index of `cosmere.epub` is user-provided metadata; the EPUB bytes, edition, chapter structure, and locators have **not** been verified by this catalog.
- Seven Roshar EPUBs are reported: five main novels, `Danzante del Filo`, and `Esquirla del amanecer`. Exact titles/editions for the five main novels remain pending inspection of their EPUB metadata.
- No passages, extracted text, plot summaries, or chapter claims are stored here.
- A catalog entry is not evidence that a source is mounted, readable, authentic, or authorized for a particular reader.
- Until a source is inspected, retrieval must report it as unavailable/unverified and must not synthesize source-specific facts.

## Reported `cosmere.epub` index

| Stable catalog key | Reported title | Metadata status |
|---|---|---|
| `mistborn-final-empire` | El Imperio Final | User-reported index only |
| `mistborn-well-of-ascension` | El Pozo de la Ascensión | User-reported index only |
| `mistborn-hero-of-ages` | El Héroe de las Eras | User-reported index only |
| `mistborn-alloy-of-law` | Aleación de ley | User-reported index only |
| `mistborn-shadows-of-self` | Sombras de identidad | User-reported index only |
| `mistborn-bands-of-mourning` | Brazales de Duelo | User-reported index only |
| `mistborn-lost-metal` | El metal perdido | User-reported index only |
| `warbreaker` | El aliento de los dioses | User-reported index only |
| `elantris` | Elantris | User-reported index only |
| `white-sand-vol-1` | Arena blanca vol. 1 | User-reported index only |
| `white-sand-vol-2` | Arena blanca vol. 2 | User-reported index only |
| `white-sand-vol-3` | Arena blanca vol. 3 | User-reported index only |
| `tress-emerald-sea` | Trenza del mar Esmeralda | User-reported index only |
| `yumi-nightmare-painter` | Yumi y el pintor de pesadillas | User-reported index only |
| `sunlit-man` | El Hombre Iluminado | User-reported index only |
| `darkside-isles` | Islas de la ascuaoscura | User-reported index only |
| `arcanum-unbounded` | Arcanum ilimitado | User-reported index only |

## Reported Roshar EPUBs

| Stable catalog key | Reported title | Metadata status |
|---|---|---|
| `roshar-main-1` … `roshar-main-5` | Five main novels; exact titles pending EPUB metadata inspection | User-reported count only |
| `edgedancer` | Danzante del Filo | User-reported index only |
| `dawnshard` | Esquirla del amanecer | User-reported index only |

## Promotion requirements

A source may move beyond `user-reported` only after a local source adapter verifies, without exporting copyrighted text:

1. File presence and readable container structure.
2. EPUB metadata sufficient to identify title/edition.
3. A stable, edition-specific manifest revision.
4. A chapter/reading-order map with stable locators.
5. A provenance record linking each retrieved evidence item to that manifest and locator.

Failed or partial inspection must remain explicitly unavailable. Never infer chapter ordinals from title order, cross-edition numbering, or a filename. Store only the minimum metadata and original summaries needed by the product; do not commit extracted book text.
