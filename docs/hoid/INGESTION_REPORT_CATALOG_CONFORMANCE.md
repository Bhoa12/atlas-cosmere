# Hoid: redacted EPUB ingestion report conformance

## Purpose

This gate closes a semantic gap between the approved metadata-only bibliography and a redacted ingestion report. JSON Schema shape validation is not sufficient: the report must cover exactly the approved catalog, preserve exact work IDs and titles, and enforce global uniqueness of source and structural-unit identifiers.

## Contract

`validateIngestionReportAgainstCatalog(catalog, report)` accepts:
- an approved catalog array containing stable `id` and exact `title` fields;
- a version-1 redacted report with one entry per catalog item;
- per-entry `workId`, `title`, `sourceId`, `status`, `edition`, `units`, and `warnings`;
- an edition attestation with `editionId`, a 64-character hexadecimal SHA-256 string, and `manifestRevision`;
- structural units containing globally unique `unitId` values.

Statuses are `available`, `unavailable`, and `needs_review`. An available entry must contain at least one structural unit. Non-available entries must contain none.

## Security and privacy boundaries

- No passage text, markup, local file paths, embeddings, or prompts are accepted or emitted.
- Unknown works, title drift, incomplete inventories, duplicate source IDs, and duplicate unit IDs fail closed.
- The function reads own data properties only; it does not execute getters.
- The result lists only stable work IDs and aggregate counts, never book content.
- This is a consistency check on a report, not proof that an EPUB exists, that its digest matches file bytes, or that its content has been reviewed.
- A separate trusted ingestion worker must hash the actual private file bytes and authenticate the report before this result can be used for operational readiness.
- Passing this gate does not grant spoiler authorization or permit retrieval. Existing progress and spoiler policy gates remain mandatory.

## Test

Run:

```sh
node --test packages/hoid-importer/ingestion-report-conformance.test.mjs
```

The test fixture is synthetic and deliberately contains three works. Production validation must use the approved 24-entry catalog, not this fixture.
