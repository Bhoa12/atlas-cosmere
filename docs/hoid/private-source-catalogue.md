# Hoid: canonical private-source catalogue

## Purpose
This catalogue records the 24 works declared by the reader: 17 entries from
`cosmere.epub` and seven Roshar EPUB entries. It is bibliographic metadata,
not proof that files are mounted, parsed, or edition-verified.

## Admission states
- `declared_not_ingested`: user-declared source; no bytes inspected.
- Future states must be explicit and evidence-backed (for example
  `structurally_verified` after archive, OPF, spine and navigation checks).
- Narrative retrieval MUST remain disabled until a source has a verified
  edition-bound manifest and chapter-unit mapping.

## Safety invariants
1. Catalogue membership never authorizes narrative evidence.
2. No chapter count, chapter title, page mapping, summary, quote, or embedding
   may be inferred from this declaration.
3. An EPUB import must record a cryptographic digest and edition identity.
4. Unknown, changed, malformed, or ambiguous sources remain unverified.
5. The reader frontier is scoped to reader + work + edition + manifest revision.
6. Cross-work retrieval requires a separate explicit mode and spoiler policy.

## Validation
Run:
```sh
node --test src/hoid/private-source-catalogue.test.mjs
```

No copyrighted narrative text is stored in this catalogue.
