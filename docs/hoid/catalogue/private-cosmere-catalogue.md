# Private Cosmere catalogue v1

This manifest records only the bibliography the reader has declared. It is not an ingestion report.

## Access status

All entries are marked as metadata-only because the EPUB bytes are not mounted in the current execution environment. Consequently, this manifest does not assert that any chapter, page count, table of contents, or passage has been inspected.

## Ingestion gate

An importer may advance a work from `declared` to `inspected` only after it can read the corresponding EPUB bytes and validate:
- container and OPF metadata;
- navigation document and spine order;
- stable edition identity;
- normalized reading-unit manifest;
- deterministic manifest revision.

Do not infer chapter ordinals from display labels. Store the source navigation locator and normalized ordinal separately. Keep full-text extraction transient where possible; persist only the minimum metadata, source locators, and original evidence-backed summaries needed by the product.

## Reader progress

Progress keys must include reader ID, work ID, and edition ID. A new edition or changed normalized manifest invalidates old evidence authorization until progress is reconciled explicitly.

Cross-work answers require an explicit server-generated work set. Every work in that set must independently pass its reading-frontier check.

## Copyright and provenance

Never commit EPUB bytes, extracted full chapters, long excerpts, or copied publisher text. Narrative claims must retain a source locator and provenance classification. User-declared catalogue metadata alone is never evidence for a plot claim.
