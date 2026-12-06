# Verified reading manifest contract

The JSON Schema at `src/hoid/catalog/reading-manifest.schema.json` defines the structural shape of a reading manifest. It is intentionally metadata-only.

## Identity and ordering

- `workId` identifies a catalog entry; `editionId` distinguishes edition-specific structures.
- `revision` must identify an immutable manifest revision. Progress and evidence must carry the same revision.
- Each `unitId` is stable within that revision. `ordinal` is a one-based reading order, not a page number.
- A reader position is authorized only when its work, edition, and revision match exactly and the evidence unit ordinal is no later than the confirmed position.

## Trust boundary

Schema validity does **not** authenticate a manifest, prove its completeness, or verify its labels. A trusted ingestion process must derive the structure from an accessible source and record provenance separately. If the EPUB/manifest is unavailable or provenance is not verified, do not create an authoritative manifest and abstain from chapter-specific claims.

Labels may contain only structural/bibliographic labels. Do not put excerpts, full text, or narrative summaries in this manifest. Summaries belong in a separately governed evidence store with provenance and spoiler authorization.

The schema deliberately does not infer chronology or cross-work spoiler prerequisites. Those require a separately reviewed policy. Unknown or stale revisions fail closed.
