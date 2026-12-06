# Hoid private-source catalog

This file is a metadata-only inventory derived from the user's supplied bibliography. It is not evidence that the EPUB files are mounted, parsed, or available to the runtime.

## Rules

- Do not copy EPUB text into this repository. Store only source identifiers, verified bibliographic metadata, structural locators, and original summaries supported by accessible source passages.
- Entries with `title: null` are intentionally unresolved; do not infer titles from ordinal position. Replace them only after inspecting a verified EPUB index.
- The catalog does not encode reading order or cross-work spoiler dependencies. Those must come from a separately verified edition manifest and reviewed spoiler policy.
- A source being listed here does not mean its passages are retrievable. Retrieval must report availability and provenance; unavailable material requires abstention, not invention.
- The 17 Cosmere entries reflect the supplied index of `cosmere.epub`. Roshar's five main novels are represented by ordinal placeholders because their titles were not included in the supplied verified index; Danzante del Filo and Esquirla del amanecer are named as supplied.

No protected narrative text is stored in this catalog.

## Structural regression checks

Run `npm run test:hoid:catalog` to check stable ID uniqueness, supplied bibliography counts, unresolved Roshar titles, metadata status fields, and the metadata-only safety policy. These checks validate catalog structure only; they do not establish EPUB availability, chapter order, source authenticity, factual support, or spoiler safety. The test command has been added but has not been executed in this environment.
