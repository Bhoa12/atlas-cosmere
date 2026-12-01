# Hoid source coverage and evidence completeness

## Purpose

This audit makes the difference between catalogue presence, edition structure, navigation locators, individually inspected chapter documents, editorial staging and production knowledge explicit.

It is a metadata-only report. It is not a knowledge retrieval API, does not authorize a claim, and must never be used to unlock a chapter. `HoidEvidenceRuntime` and the existing per-work progress checks remain the only narrative authorization boundary.

## Current inventory

The checked-in catalogue contains 24 works: 17 assigned to `cosmere.epub` and 7 assigned to the Roshar EPUB sources.

| Coverage layer | Current inventory | What it proves |
|---|---:|---|
| Bibliography entries | 24 | Work identity and source group are catalogued |
| Edition structures | 24 | A conservative progress policy is recorded for every catalogue work |
| Verified numbered-chapter locators | 1,110 | Relative navigation hrefs are bound to an edition and navigation digest |
| Works with at least one verified locator | 20 | Navigation metadata exists for those work IDs |
| Individually inspected chapter documents | 121 | Exact XHTML document bytes were fingerprinted from edition-matched private EPUBs; no prose is stored |
| Works with inspected chapter documents | 8 | Byte-level coverage spans TFE, the five Roshar novels (safe numeric prefix for Viento y Verdad), Danzante del Filo and Esquirla del amanecer |
| Original staged chapter summaries | 76 | Original editorial summaries exist in staging |
| Summaries pending review | 76 | None of those summaries is approved for production |
| Production knowledge entries | 0 | No narrative knowledge entry is active |
| Approved production claims | 0 | No claim can currently be served as verified narrative knowledge |

The 1,110 locators comprise 653 Cosmere locators and 457 Roshar locators. The Roshar total includes four additional edition-bound locators for duplicate-number chapters in Viento y Verdad; the per-work progress table reports only its safe numeric prefix. A locator verifies a navigation target only. It does not prove that the corresponding chapter body has been inspected.

## Per-work inventory

Counts are: verified navigation locators / individually inspected chapter documents / staged summaries.

### `cosmere.epub`

| Work ID | Work | Locators | Inspected bodies | Staged summaries | Progress limitation |
|---|---|---:|---:|---:|---|
| `tfe` | El Imperio Final | 38 | 12 | 11 | Numeric chapters |
| `woa` | El Pozo de la Ascensión | 59 | 0 | 0 | Numeric chapters |
| `hoa` | El Héroe de las Eras | 82 | 0 | 0 | Numeric chapters |
| `aol` | Aleación de ley | 20 | 0 | 0 | Numeric chapters |
| `sos` | Sombras de identidad | 26 | 0 | 0 | Numeric chapters |
| `bom` | Brazales de Duelo | 31 | 0 | 0 | Numeric chapters |
| `tlm` | El metal perdido | 74 | 0 | 0 | Numeric chapters |
| `warbreaker` | El aliento de los dioses | 58 | 0 | 0 | Numeric chapters |
| `elantris` | Elantris | 47 | 0 | 0 | Only the unambiguous numeric prefix 1–47 is enabled; 48, 51 and 57 have duplicate locators |
| `white-sand-1` | Arena blanca vol. 1 | 0 | 0 | 0 | Volume segmentation required |
| `white-sand-2` | Arena blanca vol. 2 | 0 | 0 | 0 | Volume segmentation required |
| `white-sand-3` | Arena blanca vol. 3 | 0 | 0 | 0 | Volume segmentation required |
| `tress` | Trenza del mar Esmeralda | 64 | 0 | 0 | Numeric chapters |
| `yumi` | Yumi y el pintor de pesadillas | 41 | 0 | 0 | Numeric chapters |
| `sunlit` | El Hombre Iluminado | 52 | 0 | 0 | Numeric chapters |
| `isles` | Islas de la ascuaoscura | 61 | 0 | 0 | Numeric chapters |
| `arcanum` | Arcanum ilimitado | 0 | 0 | 0 | Collection sections need independent cursors |

### Roshar EPUBs

| Work ID | Work | Locators | Inspected bodies | Staged summaries | Progress limitation |
|---|---|---:|---:|---:|---|
| `twok` | El Camino de los Reyes | 75 | 26 | 25 | Numeric chapters |
| `wor` | Palabras radiantes | 89 | 11 | 1 | Numeric chapters |
| `ob` | Juramentada | 122 | 11 | 1 | Numeric chapters |
| `row` | El Ritmo de la Guerra | 117 | 11 | 1 | Numeric chapters |
| `sawt` | Viento y Verdad | 15 | 11 | 0 | Four distinct locators preserve duplicate labels 12 and 14; numeric progress remains capped at chapter 11 |
| `edgedancer` | Danzante del Filo | 20 | 20 | 19 | Numeric chapters |
| `dawnshard` | Esquirla del amanecer | 19 | 19 | 18 | Numeric chapters |

## Interpretation rules

1. **Catalogue entry is not source access.** A bibliography record identifies a supplied work; it does not prove that any passage was read.
2. **Edition structure is not navigation coverage.** Chapter counts are derived from the recorded edition structure and exclude unmodelled front/back matter and special sections.
3. **Navigation locator is not body inspection.** A TOC href plus navigation digest proves only that the target is represented in the inspected navigation document.
4. **Body inspection is sparse and exact.** A chapter counts as inspected only when its exact XHTML bytes have an edition-bound locator and an allowlisted SHA-256 digest.
5. **Staging is not approval.** All 76 summaries remain `pending-review`. The 88-record editorial bundle being `ready-for-review` means its cross-references are structurally complete, not that any record has been approved.
6. **Production remains empty.** The knowledge registry, approved-claim registry and topic-assignment activation receipt remain empty/null.
7. **Ambiguity remains blocked.** Elantris, Viento y Verdad, Arena blanca and Arcanum ilimitado retain their conservative progress policies. This report does not infer missing locators or section boundaries.
8. **No cross-book unlock.** A verified chapter or cursor in one work never authorizes evidence from another work.

## Implementation

- `src/hoid/sourceCoverage.ts` builds the immutable report from the checked-in bibliography, edition policies, reading manifests, sparse navigation/document allowlists, staging drafts and production registry.
- `src/hoid/verifiedChapterDocuments.ts` exposes the sorted chapter numbers whose original XHTML bytes were individually inspected. It exposes no prose or hashes through the coverage report.
- `src/hoid/sourceCoverage.test.ts` asserts the 24-work inventory, 1,110 locators, 120 byte-fingerprinted chapter documents, 75 pending summaries, ambiguous/segmented policies and empty production registries.
- `hoid-source-coverage-audit.yml` runs the coverage and source-boundary regressions with strict TypeScript checks.

## Scope of Run 165 (historical)

Run 165 materialized the three unique Roshar EPUBs currently present in the Library and inspected only these chapter-body targets:

- El Camino de los Reyes, chapters 9–10 — OEBPS/Text/L1-023.xhtml and OEBPS/Text/L1-024.xhtml;
- Danzante del Filo, chapters 10–11 — OEBPS/Text/010.xhtml and OEBPS/Text/011.xhtml;
- Esquirla del amanecer, chapters 10–11 — OEBPS/Text/10.xhtml and OEBPS/Text/11.xhtml.

For each source, the navigation-document digest matched the edition-bound value already recorded in the repository. Each target was confirmed in the EPUB OPF manifest and spine before its exact XHTML bytes were SHA-256 fingerprinted. Six original Spanish summaries were added to staging with the next-chapter unlock boundary. All remain pending review.

At the time of Run 165, the Library listing did not include cosmere.epub, so no new Cosmere chapter was inspected in that run. The existing Cosmere catalogue and navigation metadata remain structural records only.

No EPUB, XHTML body, copied passage, image, extracted text or private device URI is committed. The report contains work metadata, counts and chapter numbers only.


## Run 168 — Cosmere and Roshar chapter expansion

Four additional chapter bodies were inspected from the current Library copies. For every EPUB, the recorded navigation digest was rechecked; the target was resolved from the EPUB navigation document, matched to exactly one OPF manifest item, confirmed in the reading spine, and SHA-256 fingerprinted from the original XHTML bytes.

| Work | Chapter | Relative XHTML target | Document SHA-256 | Future unlock |
|---|---:|---|---|---:|
| El Imperio Final | 4 | EPUB/books/b000001/OEBPS/Text/004.xhtml | 6b729cfc609f926a4bac5b10f3eb5148a7c8935adde54f51f4ff13b9995b35d7 | 5 |
| El Camino de los Reyes | 11 | OEBPS/Text/L1-025.xhtml | 3198740aafd799096672d6a893b925c08a4f33819219e7769761319eaea97ae5 | 12 |
| Danzante del Filo | 12 | OEBPS/Text/012.xhtml | d02ecf9613cb9ae5ff8f95984b2a7bcdf56b19c72e9dcc6f193a1a959150155c | 13 |
| Esquirla del amanecer | 12 | OEBPS/Text/12.xhtml | d5d73c0ebaaaeccf2dfbd2f16315aa521b860c043c0b61b971bbce76b7bc8990 | 13 |

Four original Spanish summaries were added to staging. All remain pending review; no production registry, approved-claim registry or activation receipt was changed. The staging inventory now contains 39 summaries backed by 39 individually inspected chapter documents. The 24-work catalogue and 1,106 verified navigation locators are unchanged.

No EPUB bytes, XHTML bodies, copied passages, images, extracted prose or private file paths were committed.


## Run 170 — four additional chapter documents

The Library copies of `cosmere.epub` and the three Roshar EPUBs were re-opened for this batch. Each ZIP passed CRC validation. The recorded navigation-document SHA-256 was rechecked, and every target was resolved from navigation, matched to the OPF manifest and confirmed in the reading spine before the original XHTML bytes were fingerprinted.

| Work | Chapter | Relative XHTML target | Document SHA-256 | Completed-through watermark | Minimum open cursor |
|---|---:|---|---|---:|---:|
| El Imperio Final | 5 | EPUB/books/b000001/OEBPS/Text/005.xhtml | ec48d5ed29ede0760a63d913fcc71d79c908d879fe62841fe6cbfc64d90676d8 | 5 | 6 |
| El Camino de los Reyes | 12 | OEBPS/Text/L1-032.xhtml | 1f220d29b388c67834fb11d21fdb120407d1220531d735f946c00cc26223e838 | 12 | 13 |
| Danzante del Filo | 13 | OEBPS/Text/013.xhtml | 341ffa8144efe7c054d92bbedd54246889a92b268db7b62118f6b651095a516d | 13 | 14 |
| Esquirla del amanecer | 13 | OEBPS/Text/13.xhtml | e0a97fb4d28b90b99169e6afcdf4fbd3e42b67c1ff5b0c61e0cb4aad6405544c | 13 | 14 |

The four navigation digests remain the registered edition values: Cosmere `85c53b4a…`, Roshar omnibus `08280d2a…`, Edgedancer `5b98fb80…` and Dawnshard `8ae9931d…`. All four targets matched their exact edition navigation entries, manifest items and spine entries.

Four original Spanish summaries were added to staging with summary digests and exact edition-bound provenance. All remain pending review. The current inventory is 43 inspected chapter documents and 43 staged summaries across the same four works. Production knowledge remains empty; no approved claim or activation receipt was added.

The evidence watermark is the completed-through chapter N. The open reader cursor must reach N+1. The cursor/evidence integration regression tests this boundary for all four new drafts and confirms that progress in another book cannot unlock them.

No EPUB bytes, XHTML bodies, copied passages, extracted prose, images or private file paths were committed.


## Run 174 — three additional Roshar chapter documents

The latest Library copies of the Roshar omnibus, Danzante del Filo and Esquirla del amanecer were inspected. Each ZIP passed CRC validation; each registered navigation digest matched; every chapter target was confirmed in the OPF manifest and spine before its XHTML bytes were fingerprinted.

The new documents are El Camino de los Reyes chapter 13 (`L1-033.xhtml`), Danzante del Filo chapter 14 (`Text/014.xhtml`) and Esquirla del amanecer chapter 14 (`Text/14.xhtml`). Their exact edition and document digests, unlock watermarks and source checks are recorded in [RUN174_ROSHAR_CHAPTER_EXPANSION.md](RUN174_ROSHAR_CHAPTER_EXPANSION.md).

Three original Spanish summaries were added to staging. The current inventory is 46 inspected chapter documents and 46 pending summaries. Production knowledge remains empty, with zero approved claims and no activation receipt. No EPUB, XHTML body, copied passage, extracted prose, image or private file path was committed.


## Run 175 — cuatro nuevos documentos de capítulo

Se reabrieron los cuatro EPUB privados y se comprobó que sus huellas de navegación coincidían con las ediciones registradas. Cada XHTML nuevo se resolvió desde la navegación, se encontró en el manifiesto OPF y en el reading spine, y se fingerprintó desde los bytes originales.

| Obra | Capítulo | Destino XHTML relativo | SHA-256 del documento |
|---|---:|---|---|
| El Imperio Final | 6 | `books/b000001/OEBPS/Text/006.xhtml` | `8b8596f106ac9f0510624c86849750358a934ab064036f91a70189378deda299` |
| El Camino de los Reyes | 14 | `L1-034.xhtml` | `6b5e5693ebbf7825cdbf9b0be1538641e8e412bfe8aba322453a80ec113d5e4e` |
| Danzante del Filo | 15 | `Text/015.xhtml` | `0cf7efadeb8eae0c6c3563cb0bd5e7beef853bb1d75dfa69ba6734af7c7aa786` |
| Esquirla del amanecer | 15 | `Text/15.xhtml` | `8ddd62ba14191c2a333e6da18beabc5205f50b6aa45472cfd16e25e6ba573dd5` |

Cuatro resúmenes originales en español se añadieron a staging con SHA-256 propio, localizador exacto y watermark de capítulo completado N. El cursor mínimo de lectura es N+1. Los cuatro permanecen pendientes de revisión independiente.

El inventario actualizado es de **50 documentos de capítulo inspeccionados y 50 resúmenes originales pendientes de revisión**, en cuatro obras. El catálogo sigue conteniendo 24 obras y 1.106 localizadores de navegación verificados. No se ha aprobado ninguna afirmación, no hay conocimiento en producción ni recibo de activación.

No se han subido EPUBs, XHTML, texto extraído, pasajes, imágenes ni rutas privadas.


## Run 176 — tres nuevos documentos de Roshar

Se inspeccionaron tres capítulos nuevos desde las copias actuales de la biblioteca privada. Los contenedores ZIP superaron CRC; las huellas de navegación coincidieron con las ediciones registradas; cada destino se resolvió desde la navegación, se confirmó en el manifiesto OPF y en el reading spine, y se fingerprintó desde los bytes XHTML originales.

| Obra | Capítulo | XHTML relativo | SHA-256 del documento |
|---|---:|---|---|
| El Camino de los Reyes | 15 | `L1-035.xhtml` | `43ff1d4f608fb3ec230923d92edadd09bc3c9606d72d506b547c7be43266f492` |
| Danzante del Filo | 16 | `Text/016.xhtml` | `d3a247b59d08735b83baa9840ef9e5058cc3f2108c931d66f06d370c4d41a4dd` |
| Esquirla del amanecer | 16 | `Text/16.xhtml` | `d62fefc1ce3e6eab0a0cfa5fa8e08819d5d5a9d3a2b2d12015ffaa9411cd18a2` |

Se añadieron tres resúmenes originales en español, todos pendientes de revisión. El inventario asciende a **53 documentos de capítulo y 53 resúmenes pendientes**, en cuatro obras. El catálogo conserva 24 obras y 1.106 localizadores. La producción sigue vacía, con cero afirmaciones aprobadas y sin recibo de activación.

La búsqueda actual en Library y archivos de conversación no encontró `cosmere.epub`; por ello El Imperio Final capítulo 7 no se inspeccionó y permanece como candidato de metadatos. No se subieron EPUBs, XHTML, pasajes, imágenes ni rutas privadas.


## Run 178 — El Imperio Final chapter seven

The current Library copy of `cosmere.epub` was re-opened for the next planned TFE chapter. The full ZIP container passed CRC validation. The EPUB 3 navigation document SHA-256 matched the registered Cosmere edition digest (`85c53b4a…`). The Chapter 7 navigation target resolved to exactly one OPF manifest item and was present in the reading spine. The exact XHTML bytes were fingerprinted as `fd79119ff64538b1d9fbe0d5d40ff9db8215afd144a27071c7c35b19b5ed1ac3`.

One original Spanish summary was added to staging with its exact edition-bound locator and source digest. Its completed-through evidence watermark is chapter 7; the minimum open reader cursor is chapter 8. It remains `pending-review` and is not part of production knowledge.

The current inventory at the end of Run 178 was **54 individually inspected chapter documents and 54 original summaries pending review**, across the same four works. The catalogue remained at 24 works and 1,106 verified navigation locators. Approved claims and production knowledge remained at zero; the activation receipt remained null. No EPUB bytes, XHTML bodies, copied passages, images or private file paths were committed.


## Run 181 — El Imperio Final chapter eight

The current Library copy of `cosmere.epub` was materialized locally for a one-chapter inspection. The complete ZIP passed CRC validation. The EPUB navigation SHA-256 matched the registered edition digest. The Chapter 8 target resolved to one OPF manifest item, was present in the reading spine, and followed the already registered Chapter 7 XHTML digest. The exact Chapter 8 XHTML digest is `5dc769cfdd8dfbfa91292ec9421b0ede94c8e1b05fd3560f9d9503b058e43d48`.

One original Spanish summary was added to editorial staging. Its evidence source and completed-through watermark are Chapter 8; the first cursor eligible to unlock it is Chapter 9. It remains `pending-review` and is not production knowledge.

The current inventory is **55 individually inspected chapter documents and 55 original summaries pending review**, across four works. The catalogue remains at 24 works and 1,106 verified navigation locators. Approved claims and production knowledge remain at zero; the activation receipt remains null. The EPUB was not committed; no XHTML body or copied passage was uploaded.

## Run 191 — three additional Roshar chapter documents

The current private Library copies of the Roshar omnibus, Danzante del Filo and Esquirla del amanecer were re-opened. Each ZIP passed CRC validation. The registered navigation SHA-256 remained unchanged for each edition. The immediately preceding inspected chapter digest also matched the existing allowlist, preserving edition continuity.

Each new chapter target was resolved from the EPUB NCX navigation, matched to exactly one OPF manifest item and confirmed in the reading spine before the exact XHTML bytes were fingerprinted.

| Work | Chapter | Relative XHTML target | Document SHA-256 | Summary SHA-256 | Minimum reader cursor |
|---|---:|---|---|---|---:|
| El Camino de los Reyes | 16 | `OEBPS/Text/L1-037.xhtml` | `1f9d38db4cde7a471586ff7ed5d88cbef7a72b3616020ca1c4d8f06093e7da32` | `0144eabf67c561f71884fb03a523cbf5d8f42f8458dc72fe3aded5bb64d99076` | 17 |
| Danzante del Filo | 17 | `OEBPS/Text/017.xhtml` | `250c26f671df7422277711bbefd1f72a381a5dd1791bb28d9efb50e7e8c1352c` | `03d9f250332a63ef25c0a8a592b1d1d3d0a08ab3fd511e4db138ba4b13b29576` | 18 |
| Esquirla del amanecer | 17 | `OEBPS/Text/17.xhtml` | `85fe1ee6a0224ef0ebc04c8f3e327e30a6553f2623a7482be66d5a4e1b2af840` | `c341e1d3a83e251680ad04e2b80cdc95d5ade8cff1e1faf58dec3bd9520c3495` | 18 |

The three original Spanish summaries were added to editorial staging only. All remain `pending-review`; no production knowledge, approved claim or activation receipt was changed. The completed-through watermark is chapter N and the first eligible open cursor is N+1.

The current inventory is **58 individually inspected chapter documents and 58 original summaries pending review**, across the same four works. The catalogue remains at 24 works and 1,106 verified navigation locators. Production knowledge and approved claims remain empty.

No EPUB, XHTML body, copied passage, extracted prose, image or private device path was committed.



## Run 192 — El Imperio Final, capítulo 9

The current Library copy of `cosmere.epub` was explicitly selected for a candidate-only inspection. The complete ZIP passed CRC validation. Its navigation-document SHA-256 matched the registered `cosmere-epub-merged-v1` edition digest. The previously registered chapter-eight XHTML digest also matched, confirming continuity with the inspected prefix.

The chapter-nine navigation target `books/b000001/OEBPS/Text/009.xhtml` was resolved from the EPUB navigation document, matched exactly one OPF manifest item, and was confirmed in the reading spine. The original XHTML bytes produced document SHA-256 `e08f8b2845eb2d15ed9a1ad517d2207501ba0068f25797643e127919d92daedb`.

One original Spanish summary was staged with summary SHA-256 `a53963d7734af570e745e6a569ed1eeafa374eab234f7eac1bacd94d1020a5be`, exact edition-bound provenance and a completed-through evidence watermark of chapter 9. Its first eligible open reader cursor is chapter 10. It remains `pending-review`; no approved claim, activation receipt or production knowledge was added. No EPUB bytes, XHTML body, copied passage, extracted source text, image or private file path was committed.

The current inventory is **59 individually inspected chapter documents and 59 original summaries pending review**, across the same four works. The catalogue remains at 24 works and 1,106 verified navigation locators. The next TFE candidate is chapter 10; the Roshar continuation candidates remain chapters 17, 18 and 18.


## Run 194 — three additional Roshar chapter documents

The current allowlist now contains 62 individually inspected chapter documents and 62 original summaries pending review. The new documents are El Camino de los Reyes chapter 17, Danzante del Filo chapter 18 and Esquirla del amanecer chapter 18. Their source bytes were checked against the already registered edition navigation digests, exact OPF manifest entries and reading spine membership. The preceding chapter digests matched the existing allowlist before each new chapter was inspected.

The new document digests are:

- `twok` chapter 17: `c51c420645b3634d4c99791e215827fda7781a5f5d073ee8516673e61cb7d35e`
- `edgedancer` chapter 18: `fc630c1dccc3e10f77d857bf6d4680cf6a004def6f6a3a2d9810a8906219f671`
- `dawnshard` chapter 18: `6025dc6682d083d272e1cc1899c978c2e99fa722b1a5dcb76aa634703342546b`

All three original summaries are staging-only and pending editorial review. Their completed-through watermark is chapter N and the minimum eligible reader cursor is N+1. Production knowledge and approved claims remain empty. No EPUB bytes, XHTML bodies, source passages or private file paths were committed.


## Run 229 — four additional chapter-document fingerprints

The current Library copies of `cosmere.epub`, the Roshar omnibus, `Danzante del Filo` and `Esquirla del amanecer` were materialized locally for metadata and byte-integrity checks only. All four ZIP archives passed CRC validation. Their registered navigation fingerprints matched the checked-in edition values: Cosmere EPUB 3 navigation, Roshar omnibus EPUB 3 navigation, and the EPUB 2 NCX documents for the two standalone novellas.

For each new target, the exact relative href was present in the selected navigation document, resolved to exactly one OPF manifest item, appeared in the reading spine, and its raw uncompressed XHTML bytes matched the SHA-256 added to the sparse allowlist. The immediately preceding chapter digest also matched the existing allowlist, confirming continuity with the already inspected prefix.

| Work | New chapter document | Relative XHTML target | Bytes | Document SHA-256 | Earliest future reader cursor |
|---|---:|---|---:|---|---:|
| El Imperio Final | 10 | `books/b000001/OEBPS/Text/010.xhtml` | 42,882 | `a1a42419b3a0e8c63fdd15c6ec63d556dc11dfb3c3b9cffc04265d2c4a7ac472` | 11 |
| El Camino de los Reyes | 18 | `L1-040.xhtml` | 59,816 | `e8fec5f6b12f132a5469db8cc40afa90f31e675450c6b0f7050a64d94e6813cc` | 19 |
| Danzante del Filo | 19 | `Text/019.xhtml` | 21,124 | `50771bbaad3f2767b1e4dd626b5bca7150ee980f858d83729d6469e70fefe9bd` | 20 |
| Esquirla del amanecer | 19 | `Text/19.xhtml` | 28,200 | `fdfdc11b97d409903be789ffd09b885bc3ab1c039cfae4ccbf4047005300bac6` | 20 |

The inspected-document inventory is now 66 across the same four works. The staging inventory remains 62 original summaries, all pending independent review: Run 229 created no summaries and no claims. Production knowledge and approved claims remain empty. The planner now has three continuation tasks (El Imperio Final chapter 11, El Camino de los Reyes chapter 19 and Danzante del Filo chapter 20); Esquirla del amanecer is complete only for its 19 numbered manifest chapters, not for unmodelled front/back matter or narrative evidence.

No EPUB bytes, XHTML body, chapter title, copied passage, extracted prose, image or private device URI was committed. The new allowlist stores only edition-bound document digests.


## Run 230 — two additional Roshar chapter documents and original summaries

The current Library EPUB-filtered listing contained the Roshar omnibus and Danzante del Filo, but did not return `cosmere.epub`. Both available source archives passed ZIP CRC validation. Their registered navigation digests matched the edition allowlist; each target was resolved from navigation, matched to exactly one OPF manifest item, confirmed in the reading spine, and fingerprinted from the original uncompressed XHTML bytes. The immediately preceding chapter digest also matched the existing allowlist.

| Work | Chapter | Relative XHTML target | Bytes | Document SHA-256 | Earliest future reader cursor |
|---|---:|---|---:|---|---:|
| El Camino de los Reyes | 19 | `Text/L1-041.xhtml` | 41,194 | `075a2440369deb756c3aab32e76596eb85c1c1e4e45c2255a8edf5447a1a9867` | 20 |
| Danzante del Filo | 20 | `Text/020.xhtml` | 14,795 | `db048fc62821ddc627d004048f608b8cc55aa2465cebca4c318ac38d1bbf6c63` | 21 |

Two original Spanish summaries were added to editorial staging: `twok.chapter-019.dalinar-ancient-vision-and-radiants` and `edgedancer.chapter-020.lift-returns-to-azimir-and-aids-refugees`. Both are bound to their exact edition, locator, document digest and summary digest. Both remain `pending-review`; their chapter-N evidence watermark requires the reader to complete N and reach cursor N+1. They do not alter progress or authorize production retrieval.

The current inventory is **68 individually inspected chapter documents and 64 staged summaries**, all 64 pending independent review. Production knowledge and approved claims remain empty. The next continuation queue is El Imperio Final chapter 11 and El Camino de los Reyes chapter 20. Danzante del Filo is now complete only within its 20 numbered manifest units; Esquirla del amanecer remains complete only within its 19 numbered manifest units.

No EPUB bytes, XHTML body, chapter title, copied passage, extracted prose, image or private device URI was committed. No new Cosmere chapter was inspected because `cosmere.epub` was not present in the current EPUB-filtered Library listing.


## Run 231 — El Camino de los Reyes chapter 20

The selected Roshar omnibus EPUB passed ZIP CRC validation. Its navigation SHA-256 matched the registered edition value `08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025`. Chapter 20 resolved to the single navigation target `Text/L1-042.xhtml`, exactly one OPF manifest item and one reading-spine entry. The preceding chapter-19 XHTML digest matched the existing allowlist. The chapter-20 document is 6,043 bytes with SHA-256 `54d359607c877ed3312095477855b1d824dab6e4f699d9a9f76979254b76f81d`.

One original Spanish summary was added to editorial staging, bound to the exact edition, navigation digest, locator and document digest. It remains `pending-review`; its evidence watermark is chapter 20, so the earliest reader cursor is chapter 21. It is not available to production retrieval.

The current inventory is **69 individually inspected chapter documents and 65 staged summaries**, all 65 pending independent review. The continuation queue advances El Camino de los Reyes to chapter 21. `cosmere.epub` was not present in the current EPUB-filtered Library listing, so El Imperio Final chapter 11 remains uninspected. No reading progress, spoiler authorization, production registry or activation receipt was changed.

No EPUB, XHTML body, extracted prose, chapter title, image or private URI was committed.


## Run 232 — El Camino de los Reyes chapter 21

The Library's Roshar omnibus EPUB was reselected and revalidated. ZIP CRC validation passed; the registered navigation SHA-256 remained 08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025; chapter 20's previously registered XHTML digest matched. Chapter 21 resolved to the single navigation target L1-043.xhtml, exactly one OPF manifest item and one reading-spine entry. The chapter body is 31,523 bytes with SHA-256 08954cd89c6ec48a8de4e6114338593cf65279acc5c17afd79627c1e827c761b.

One original Spanish summary was added to editorial staging with the exact edition, navigation, locator and document provenance. Its summary SHA-256 is a9686d904b5cc7258477b6db18e7d965624dfa1d5051e2d380294909c101cbbd. It remains pending-review; the chapter-21 watermark requires reader cursor 22. The inventory is now 70 individually inspected chapter documents and 66 staged summaries, all pending independent review. Production knowledge and approved claims remain empty. The next continuation tasks are El Imperio Final chapter 11 and El Camino de los Reyes chapter 22. The current Library EPUB listing still does not contain cosmere.epub, so no new El Imperio Final chapter was inspected.

No EPUB bytes, XHTML body, extracted passage, chapter title, image or private URI was committed. The chapter summary is original editorial prose and is not available to production retrieval.


## Run 233 — El Imperio Final chapter 11 and Run 232 CI regression repair

The exact Library file `cosmere.epub` was selected for this inspection. Its ZIP central directory passed CRC validation, the registered EPUB navigation digest matched `85c53b4a8a24bffdd1c2cbba99bcd5da47d47b78589d784047e0fcb9cfab7aee`, and the previously recorded chapter-10 XHTML digest matched before chapter 11 was read. Chapter 11 resolved to one navigation entry, one OPF manifest item and one reading-spine member at `books/b000001/OEBPS/Text/011.xhtml`. The exact XHTML document is 21,417 bytes with SHA-256 `c60a18a9ce32dc892111e09e36390672cfa7f30626bdf648394cd4f04e8b4ae2`.

One original Spanish summary, `tfe.chapter-011.vin-kelsier-camon-attack`, was staged with the edition, navigation, relative locator and document digest. Its summary SHA-256 is `ac7e05bf315a566f32da1f1dff741c7bbf80fb4b45bf76f3c0ce490c3bf47ce7`. It remains `pending-review`; its chapter-11 evidence watermark requires reader cursor 12. No claim was approved and production knowledge remains empty.

The current inventory is **71 individually inspected chapter documents and 67 staged summaries**, all 67 pending independent review. The next metadata-only continuation tasks are El Imperio Final chapter 12 and El Camino de los Reyes chapter 22. The plan remains non-authorizing and still requires explicit local source selection for every future inspection.

Run 232's final-head CI exposed two stale assertions shared by eight dependent workflows: the chapter-document test still expected El Camino de los Reyes chapter 21 to be absent, and the navigation audit still expected only 20 inspected Roshar documents. This run updates those expectations, adds positive digest assertions for both newly recorded documents, and preserves negative assertions for TFE chapter 12 and Roshar chapter 22.

No EPUB bytes, XHTML body, extracted passage, image, reading progress, spoiler authorization, production claim or activation receipt was committed or changed.


## Run 321 — explicit Roshar segmentation and chapter 22

The three unique Roshar EPUBs were re-opened from the current Library inventory. The five-book omnibus now has explicit TOC/spine ranges for the five novel work IDs; the two standalone novellas each map all of their navigation entries to their own work ID. The map is bound to exact package, navigation, candidate and catalogue fingerprints. Global front/back matter remains unassigned, and Viento y Verdad keeps its duplicate chapter-12 and chapter-14 locators separate.

One additional XHTML chapter document was inspected in memory: El Camino de los Reyes, chapter 22. Its raw document digest is registered in the sparse allowlist, and one original Spanish summary was staged with the completed-through unlock watermark at chapter 22 (the summary is withheld until the reader has completed chapter 22). The summary remains pending review; no production knowledge was added.

Current Run 321 counts are 72 individually inspected chapter documents and 68 original summaries pending review. The 24-work bibliography is unchanged. The current Library listing returned only the three unique Roshar EPUBs (each with a duplicate copy); cosmere.epub was not present in this run's listing, so no new Cosmere segmentation or chapter evidence was created. Run 320's earlier inspection remains historical and was not treated as a current source read.

See RUN321_WORK_SEGMENTATION_AND_CHAPTER_22.md for exact edition fingerprints, work ranges, the chapter locator and the privacy boundary.

## Run 322 — El Camino de los Reyes chapter 23 and cross-work spoiler gate

The Roshar omnibus was re-opened from the current Library EPUB inventory. Its OPF and navigation fingerprints match the existing edition manifest. The chapter-23 navigation entry is TOC ordinal 34, points to the edition-bound locator ending in `L1-045.xhtml`, and occupies spine ordinal 50. The raw XHTML document was inspected in memory and discarded after its SHA-256 was computed:

- Work: `twok` (El Camino de los Reyes).
- Chapter: 23.
- Navigation SHA-256: `08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025`.
- Document SHA-256: `cbf8cc5fd1bfe5ef8d4d614bed5e9419f1f6ad94013aaa9e8c5bec8ce2a2b64a`.
- Editorial draft ID: `twok.chapter-023.kaladin-roca-teft-matopomo-and-bridge-four-bond`.
- Summary SHA-256: `cd46838d190f810cebec4a90575e6c681defe13fc5d4ce723e2b27ce4fed6833`.
- Review status: pending; no production registration.

The summary's completed-through watermark is chapter 23, so it remains withheld until chapter 23 is completed (equivalent to opening chapter 24). It is an original Spanish paraphrase; no source passage or EPUB bytes are stored in the repository.

The current source-coverage snapshot is 73 individually inspected chapter documents across four works and 69 original summaries pending review. Four inspected documents still have no staged summary. Approved production summaries and claims remain zero.

Run 322 also adds a provider-neutral cross-work spoiler dependency contract. It requires at least two distinct known works, binds each prerequisite to a uniquely resolved chapter identity, and evaluates each work's own completed-through watermark. Missing progress, ambiguous chapter labels, duplicate work positions, stale fingerprints and out-of-range progress fail closed. The gate returns only readiness/withholding metadata and does not call a provider, promote knowledge or write production state.

The current Library EPUB filter still returns only the three unique Roshar editions (with duplicate copies); `cosmere.epub` is not available in this run's Library inventory. Its 17 bibliographic works remain catalogued but no new Cosmere chapter evidence is claimed.


## Run 346 — multi-source relationships and Roshar chapter byte fingerprints

The Library contains the five-book Roshar omnibus and separate EPUBs for Danzante del Filo and Esquirla del amanecer. Their registered navigation-document SHA-256 values were checked against the exact selected files:
- Roshar omnibus: 08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025
- Danzante del Filo: 5b98fb8090f55b3e9d597bd1317dad53bcd1b00e339196b7156aa2bd93ec1517
- Esquirla del amanecer: 8ae9931de471b771c5d426556e6d8d3c05aed58565a24d504fcba7128bca8075

All three navigation fingerprints match their registered edition structures. The five-book omnibus TOC identifies El camino de los reyes, Palabras radiantes, Juramentada, El Ritmo de la Guerra and Viento y verdad. The 23 previously registered El Camino de los Reyes chapter XHTML hashes were compared with the selected omnibus and all matched.

Forty-one additional raw XHTML byte fingerprints were added, without extracting or committing text:
- Palabras radiantes: chapters 1–10;
- Juramentada: chapters 1–10;
- El Ritmo de la Guerra: chapters 1–10;
- Viento y verdad: chapters 1–11 only.

The numeric prefix for Viento y verdad remains capped before duplicate chapter labels 12 and 14. No later chapter was added to numeric progress. The source-coverage inventory is now 114 individually fingerprinted chapter documents across eight works. This is byte-integrity evidence only; it is not narrative review, summary approval or production knowledge.

The Run 346 relationship bridge now converts locally approved, multi-work chapter reviews plus resolved entity drafts into an existing editorial relationship draft and review packet. Every source chapter remains a mandatory AND requirement. The bridge does not create a graph edge, promote production knowledge, mutate progress, call a provider or authorize spoilers.

The current Library EPUB-filtered listing still does not contain `cosmere.epub`. The 17-work Cosmere catalogue remains metadata-only in this run. No Cosmere chapter hashes or new narrative claims were created. All 69 existing summaries remain pending independent review; approved claims and production knowledge remain zero. No EPUB bytes, XHTML, copied passages, extracted prose, chapter titles or private file paths were committed.

## Run 431 — coverage documentation consistency

The current inventory above is now checked against `getHoidSourceCoverageReport()` by `src/hoid/sourceCoverage.test.ts`. The test compares all 24 per-work rows (navigation locators, individually inspected chapter documents and staged summaries) as well as the aggregate catalogue, navigation, chapter-body and editorial counts. This prevents a future code update from silently leaving the human-readable audit stale.

The reconciled snapshot contains 114 individually inspected chapter documents across eight works and 69 original staged summaries, all pending review. The five main Roshar novels account for 64 inspected chapter documents (23 in El Camino de los Reyes, 10 each in Palabras radiantes, Juramentada and El Ritmo de la Guerra, and the safe 11-chapter prefix in Viento y Verdad). El Camino de los Reyes has 22 staged summaries (chapters 1–17 and 19–23); chapter 18 remains absent from staging. Production knowledge entries and approved claims remain at zero. This is a documentation/report consistency change only: it does not inspect a source, approve a summary, unlock a chapter or assert current EPUB-byte availability.

## Current private-source availability snapshot (2026-11-30)

The current Library observation is recorded separately in [PRIVATE_SOURCE_AVAILABILITY_2026-11-30.md](PRIVATE_SOURCE_AVAILABILITY_2026-11-30.md). It confirms three unique Roshar EPUB packages (five main novels plus Danzante del Filo and Esquirla del amanecer), with duplicate copies byte-identical. `cosmere.epub` was not present in the Library inventory for this observation, so its 17 catalogue entries remain metadata-only. This snapshot does not change the catalogue manifest's `accessStatus: "not-asserted"` and does not authorize narrative claims or spoiler unlocks.


## Run 437 — tres documentos adicionales de capítulo 11 de Roshar

El EPUB omnibus de Roshar se volvió a seleccionar desde el inventario EPUB de la Biblioteca. La validación CRC del ZIP pasó y la huella de navegación registrada coincidió con `08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025`. Para cada destino, el digest del XHTML del capítulo 10 coincidió con la allowlist previa; el capítulo 11 se resolvió desde la navegación, se encontró en una única entrada del manifiesto OPF, se confirmó en el spine y se fingerprintó desde los bytes XHTML descomprimidos.

| Obra | Capítulo | XHTML relativo | Ordinal del spine | Digest anterior | Digest nuevo | Borrador editorial |
|---|---:|---|---:|---|---|---|
| Palabras radiantes | 11 | `L2-023.xhtml` | 154 | `9ded7cabd6c50f30182c3f236cc8e206f3d9af6ed1e0bed28ecdfb48d1fa002d` | `e11a64cad876b993e164e7c01e08a6c1d3e367d7de2ef665ee34114995b6d921` | `wor.chapter-011.shallan-shadesmar-and-tvlakv` |
| Juramentada | 11 | `L3-024.xhtml` | 299 | `6b26b6bd6284aedb121000a803bc4873e3d610d60d2117290354eb1bf7cee307` | `e29619abc61105d7db4b40a847f534b59d9cbff3d02e0299e95c76cd4ceffbea` | `ob.chapter-011.dalinar-rathalas-and-oathbringer` |
| El Ritmo de la Guerra | 11 | `L4-025.xhtml` | 481 | `5c131c44ae47518fa09aa445a989667332ecaf639ad6fde95b47206d00118c63` | `567f4f1151fab40c53a4668aecbe066812d42b9733cb618d683fe04bcc7644a4` | `row.chapter-011.venli-listeners-and-leshwi-warning` |

Se añadieron tres resúmenes originales en español a staging. Cada uno está ligado a la obra, capítulo, edición, localizador y digest de documento exactos. Los tres permanecen `pending-review`; su watermark de evidencia es el capítulo 11, por lo que el primer cursor de lectura elegible es el capítulo 12. No se aprobó ninguna afirmación, no se añadió conocimiento de producción ni recibo de activación y no se modificaron el progreso ni las autorizaciones de spoilers.

El inventario actual es de **117 documentos de capítulo inspeccionados y 72 resúmenes originales pendientes de revisión independiente**, distribuidos en siete obras con resúmenes en staging. Las cinco novelas principales de Roshar suman 67 documentos inspeccionados: 23 en El Camino de los Reyes y 11 en cada una de Palabras radiantes, Juramentada y El Ritmo de la Guerra, además del prefijo numérico seguro de 11 capítulos de Viento y Verdad. La bibliografía de 24 obras, los 1.110 localizadores verificados, el conocimiento de producción en cero y las afirmaciones aprobadas en cero permanecen sin cambios.

Consulta [RUN437_ROSHAR_CHAPTER_11_EXPANSION.md](RUN437_ROSHAR_CHAPTER_11_EXPANSION.md) para el método de verificación de fuentes y los límites de privacidad.


## Run 438 — El Camino de los Reyes chapter 24

The private Roshar omnibus EPUB passed ZIP CRC validation. Its registered navigation SHA-256 remained `08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025`. The preceding chapter-23 XHTML digest matched the existing allowlist. The navigation document resolved the single chapter-24 entry to `L1-047.xhtml`; exactly one OPF manifest item and one spine entry matched that target (spine ordinal 52). The chapter-24 XHTML document measured 25,036 bytes and its SHA-256 is `eae02f78a90aa5981fd1d16aea3a10529a0cab75edd652f49077f888151af639`.

One original Spanish summary was staged as `twok.chapter-024.dalinar-roion-adolin-and-sadeas-inquiry`, bound to the exact work, chapter, edition, navigation digest, locator and document digest. Its summary SHA-256 is `39a62376047e65453ab75c0e7addae2fa6cbd1b0bf660da3cfdc3325d40ef25d`. It remains `pending-review`; the chapter-24 evidence watermark means the earliest eligible cursor is chapter 25. No production knowledge, approved claim, activation receipt, progress mutation or spoiler authorization was added.

The inventory is now **118 individually inspected chapter documents and 73 original summaries pending independent review**. El Camino de los Reyes has 24 inspected chapter documents and 23 staged summaries. The other work counts and the conservative Viento y Verdad duplicate-number boundary are unchanged. No EPUB bytes, XHTML body, copied passage, extracted prose, image or private file path was committed.


## Run 442 — El Camino de los Reyes chapter 25

The current Roshar omnibus was re-opened from the Library. ZIP CRC validation passed, and the registered navigation digest remained `08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025`. The preceding chapter-24 XHTML digest matched the existing allowlist. The TOC's chapter-25 entry resolved to `L1-048.xhtml` (navigation entry 36); exactly one OPF manifest item and one spine item matched it (spine ordinal 53). The XHTML document measured 22,772 bytes and its SHA-256 is `fe1ffc0569d5c4ca0cd57089de84a48cbf94a263883665c5da65a34aae060fe0`.

One original Spanish summary was staged as `twok.chapter-025.kaladin-lirin-hesina-and-roshone-arrival`, bound to the exact work, chapter, edition, navigation digest, locator and document digest. Its summary SHA-256 is `25647b66b4403e574d6fd3a8922ad9609eb3dc5272d65b20065aa0898884feff`. It remains `pending-review`; its chapter-25 watermark means the first eligible open cursor is chapter 26. The source document and extracted prose were discarded after inspection; no EPUB or XHTML body was committed.

The current inventory is **119 individually inspected chapter documents and 74 original summaries pending independent review**. El Camino de los Reyes now has 25 inspected chapter documents and 24 staged summaries. Production knowledge entries and approved claims remain zero. No progress, editorial approval or spoiler authorization changed.


## Run 459 — El Imperio Final chapter 12

The current Library copy of `cosmere.epub` was selected for a single, edition-bound chapter inspection. The ZIP central directory passed CRC validation. The EPUB navigation document at `EPUB/nav.xhtml` matched the registered `cosmere-epub-merged-v1` SHA-256 `85c53b4a8a24bffdd1c2cbba99bcd5da47d47b78589d784047e0fcb9cfab7aee`. The previously registered chapter-11 document digest also matched before chapter 12 was read.

The TOC contains one chapter-12 entry, resolving to `books/b000001/OEBPS/Text/012.xhtml`. Exactly one OPF manifest item (`r64`) and one reading-spine entry (ordinal 25) resolve to that target. The XHTML document is 42,489 bytes and its SHA-256 is `e836dc9b7d252f4c8236babf083f26cb9f5e44ac4a4efcef3e944571272a7f0a`.

One original Spanish summary, `tfe.chapter-012.vin-first-venture-ball-and-elend`, was staged with the exact edition, navigation, locator and document provenance. Its summary SHA-256 is `28389baaa2c2464b0a2406f00d210ec42b0ae6daf50da916bd537c3941f4cbc0`. It remains `pending-review`; its chapter-12 evidence watermark means the first eligible reader cursor is chapter 13. No approved claim, production knowledge, activation receipt, progress mutation or spoiler authorization was added.

The checked-in inventory is now **121 individually inspected chapter documents and 76 original summaries pending independent review**. El Imperio Final has 12 inspected chapter documents and 11 staged summaries. The deterministic continuation queue now starts with Palabras radiantes chapter 12, Juramentada chapter 12, El Ritmo de la Guerra chapter 12, El Imperio Final chapter 13 and El Camino de los Reyes chapter 27.

No EPUB bytes, XHTML body, copied passage, extracted source prose, image or private file path was committed. See [RUN459_TFE_CHAPTER12_INGESTION.md](RUN459_TFE_CHAPTER12_INGESTION.md) and [PRIVATE_SOURCE_AVAILABILITY_2026-12-01.md](PRIVATE_SOURCE_AVAILABILITY_2026-12-01.md).
