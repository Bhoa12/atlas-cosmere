# Hoid EPUB Reading Unit Classifier

## Purpose
Convert a validated EPUB navigation tree and its package spine into stable, edition-scoped reading-unit metadata. This module does not parse XHTML, inspect narrative prose, summarize chapters, or authorize spoilers.

## Classification policy
Only conservative, exact navigation-label patterns are classified (chapter, part, prologue, epilogue, interlude, appendix). All other labels remain `unclassified`. Position, filename, and neighboring headings are never used to guess a narrative role. Every result records `classificationBasis: navigation-label-only`.

## Identity and integrity
Unit IDs are deterministic for the same edition, target path, fragment, and navigation ordinal. Changing the edition changes IDs. Navigation targets must agree exactly with spine path, index, and linear status. Duplicate destinations are rejected rather than silently merged.

## Trust boundary
The input navigation tree must already have been parsed by a hardened XML adapter and resolved against the OPF manifest. This classifier is not a security substitute for those stages. Classification is structural metadata, not proof that the content was ingested or verified.

## Validation
Run:
```sh
node --test src/hoid/epub/readingUnitClassifier.test.cjs
```

Fixtures are synthetic and contain no copyrighted book text. Private Cosmere EPUBs were not accessed.
