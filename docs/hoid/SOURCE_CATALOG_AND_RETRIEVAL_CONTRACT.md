# Hoid IA: source catalog and retrieval contract

## Purpose

Treat the supplied Cosmere bibliography as a catalog of source identities, not as evidence that any passage has been ingested or retrieved. Store bibliographic metadata and reading structure only; do not include copied EPUB prose.

## Catalog scope

The verified index supplied for `cosmere.epub` lists: El Imperio Final; El Pozo de la Ascensión; El Héroe de las Eras; Aleación de ley; Sombras de identidad; Brazales de Duelo; El metal perdido; El aliento de los dioses; Elantris; Arena blanca vols. 1–3; Trenza del mar Esmeralda; Yumi y el pintor de pesadillas; El Hombre Iluminado; Islas de la ascuaoscura; and Arcanum ilimitado.

Separate private Roshar EPUBs are reported to contain the five main novels, Danzante del Filo, and Esquirla del amanecer. These are user-supplied catalog metadata; source bytes and passage accessibility must be checked independently.

## Required source identity

A source record should identify at least:
- stable work ID, distinct from display title;
- edition/manifest ID and revision;
- language and source-container identifier;
- ordered section IDs, with chapter/part labels where available;
- ingestion/access state and last verification result.

Do not infer section order from title strings or across editions. Unknown or ambiguous coordinates fail closed.

## Retrieval outcome

Adapters return a discriminated outcome:
- `retrieved`: exact source and coordinate resolved, with provenance metadata;
- `unavailable`: retrieval was attempted but the requested material could not be obtained;
- `not-checked`: no retrieval attempt has been made.

Only `retrieved` may proceed to evidence review. An index entry, title match, remembered plot detail, or model-generated citation is not a retrieved passage.

## Evidence and spoiler authorization

Every factual claim must reference host-issued evidence IDs. The trusted host—not the language model—checks source identity, edition, coordinate, and the reader's progress for that work. Cross-work claims require authorization for every supporting source independently. Missing progress, mismatched revisions, unavailable passages, and unknown coordinates deny authorization.

Keep spoiler filtering separate from retrieval and factual support. A retrieved passage can still be beyond the user's progress; an allowed coordinate does not itself establish that a claim is supported.

## Privacy and copyright

Store bibliographic metadata, structural coordinates, and original summaries only when supported by accessible sources and permitted by the project's rights policy. Do not commit full EPUB text, long excerpts, or derived substitutes that reproduce protected expression. Logs must not contain retrieved prose.

## Acceptance checks

1. Catalog presence never yields a `retrieved` outcome.
2. `unavailable` and `not-checked` cannot produce evidence IDs.
3. Unknown work, edition, section, or revision fails closed.
4. Progress is evaluated independently per work.
5. Every dependency of a cross-work claim is checked.
6. No source text is emitted in logs or committed artifacts.
7. Provider adapters cannot mint host-authorized evidence IDs.
