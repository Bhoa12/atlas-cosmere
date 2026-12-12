# Hoid source catalog registry

Status: declared bibliography only; source bytes and chapter manifests are not verified in this repository.

## Purpose

This registry records which private works the reader has declared as available. It is not evidence that an EPUB has been mounted, parsed, authenticated, or indexed. The registry deliberately contains no chapter counts, locators, summaries, excerpts, or narrative facts.

## Declared Cosmere collection

Source label: `cosmere.epub`

The following titles were declared by the user. Their presence in this list does not assert that the EPUB bytes are currently accessible.

| Stable provisional ID | Declared title | Source state |
|---|---|---|
| `cosmere-final-empire` | El Imperio Final | declared; bytes unverified |
| `cosmere-well-ascension` | El Pozo de la Ascensión | declared; bytes unverified |
| `cosmere-hero-ages` | El Héroe de las Eras | declared; bytes unverified |
| `cosmere-alloy-law` | Aleación de ley | declared; bytes unverified |
| `cosmere-shadows-identity` | Sombras de identidad | declared; bytes unverified |
| `cosmere-bands-mourning` | Brazales de Duelo | declared; bytes unverified |
| `cosmere-lost-metal` | El metal perdido | declared; bytes unverified |
| `cosmere-warbreaker` | El aliento de los dioses | declared; bytes unverified |
| `cosmere-elantris` | Elantris | declared; bytes unverified |
| `cosmere-white-sand-1` | Arena blanca, vol. 1 | declared; bytes unverified |
| `cosmere-white-sand-2` | Arena blanca, vol. 2 | declared; bytes unverified |
| `cosmere-white-sand-3` | Arena blanca, vol. 3 | declared; bytes unverified |
| `cosmere-tress` | Trenza del mar Esmeralda | declared; bytes unverified |
| `cosmere-yumi` | Yumi y el pintor de pesadillas | declared; bytes unverified |
| `cosmere-sunlit-man` | El Hombre Iluminado | declared; bytes unverified |
| `cosmere-darkside-isles` | Islas de la ascuaoscura | declared; bytes unverified |
| `cosmere-arcanum` | Arcanum ilimitado | declared; bytes unverified |

## Declared Roshar collection

The user declared separate private EPUBs containing five principal novels, plus *Danzante del Filo* and *Esquirla del amanecer*. The exact five novel titles and source filenames are not asserted here because they have not been independently inspected in this run.

| Stable provisional ID | Declared item | Source state |
|---|---|---|
| `roshar-main-01` | Principal novel 1 — title pending source inspection | declared; bytes unverified |
| `roshar-main-02` | Principal novel 2 — title pending source inspection | declared; bytes unverified |
| `roshar-main-03` | Principal novel 3 — title pending source inspection | declared; bytes unverified |
| `roshar-main-04` | Principal novel 4 — title pending source inspection | declared; bytes unverified |
| `roshar-main-05` | Principal novel 5 — title pending source inspection | declared; bytes unverified |
| `roshar-edgedancer` | Danzante del Filo | declared; bytes unverified |
| `roshar-dawnshard` | Esquirla del amanecer | declared; bytes unverified |

## Required ingestion states

Implementations must distinguish these states; they must never collapse them into a generic “available” flag:

1. `declared`: user supplied a bibliographic declaration only.
2. `bytes_present`: exact source bytes are accessible to the ingestion worker.
3. `container_validated`: EPUB container and required package metadata passed validation.
4. `structure_extracted`: navigation and spine metadata were extracted without inferring missing chapters.
5. `manifest_verified`: a stable chapter manifest was produced and reviewed for the exact edition.
6. `indexed`: permitted metadata and original, evidence-backed summaries were indexed.
7. `quarantined`: validation failed or source identity is ambiguous.

Every transition must record a source fingerprint, parser version, timestamp, and audit event. A filename or this registry alone must never advance a source beyond `declared`.

## Spoiler-safe ingestion requirements

- Keep original EPUB bytes in private source storage; never commit them to Git.
- Do not persist full copyrighted passages in logs, test fixtures, prompts, receipts, or generated artifacts.
- Extract only the minimum structural metadata needed for book/part/chapter identity.
- Preserve the source's actual navigation order; do not infer chapter numbers from filenames or headings when the EPUB structure is ambiguous.
- Bind every chapter locator to a source fingerprint, edition identity, and manifest revision.
- Quarantine missing, duplicate, malformed, or ambiguous navigation entries.
- Do not create summaries until the source and chapter boundary are verified. Summaries must be original, concise, and traceable to permitted source locations.
- Retrieval must fail closed when a source fingerprint or manifest revision differs from the reader's progress record.

## Acceptance checks before a title can be used for retrieval

- Exact source bytes are accessible and fingerprinted.
- EPUB package metadata and navigation are parsed successfully.
- Edition identity is explicit or the source is quarantined.
- Chapter manifest is deterministic and reviewed.
- No copyrighted full text is copied to the repository.
- Synthetic tests prove that unknown and future chapter locators are rejected.
- The resulting manifest is bound to the exact source fingerprint and parser version.

## Current limitation

The EPUB files were not available for byte-level inspection during creation of this registry. Consequently, this commit records only the user's declared bibliography. It does not claim that any title, chapter structure, passage, or narrative relationship has been ingested or verified.
