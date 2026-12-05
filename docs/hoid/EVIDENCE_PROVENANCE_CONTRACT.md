# Hoid evidence provenance contract

Status: design contract; no source content is asserted to be available.

## Purpose

Separate evidence identity and provenance from model-provider output. A catalog entry, located EPUB, parsed document, or generated summary is not by itself evidence that can support a factual answer.

## Evidence record

An evidence record MUST carry:

- `evidenceId`: stable identifier for this extracted unit.
- `workId`, `editionId`, and `manifestRevision`: exact bibliographic and reading-coordinate scope.
- `locator`: a structural locator resolved against that manifest (never a bare chapter number).
- `sourceState`: the source lifecycle state at extraction time.
- `contentDigest`: digest of the locally held evidence payload, not a substitute for source authentication.
- `derivation`: either `direct-structural-extract` or `original-summary`, with the summary's supporting evidence IDs.
- `createdAt` and `pipelineVersion`: audit metadata.

Do not store or transmit full copyrighted passages in provenance records. The payload is separately governed by source-access and retention policy.

## Trust rules

1. Only the trusted ingestion adapter may mint evidence records; model providers cannot.
2. Missing, malformed, stale, or mismatched provenance fails closed.
3. A digest detects accidental changes but does not prove authenticity or factual correctness.
4. An original summary must point to supporting evidence and inherit the strictest spoiler scope of its dependencies.
5. The spoiler policy authorizes evidence for a specific reader progress; provenance alone never authorizes display.
6. Re-check progress and manifest revision immediately before publication.
7. If evidence cannot be retrieved and inspected, state that it is unavailable; never infer its contents from the catalog.

## Provider boundary

Provider adapters receive only already-authorized evidence and return candidate claims with evidence IDs. They cannot change progress, source state, locators, or authorization decisions. A deterministic verifier rejects claims with absent or unauthorized evidence IDs.

## Required tests

- Missing or malformed provenance is denied.
- Wrong work, edition, or manifest revision is denied.
- A digest mismatch is denied.
- A summary with an unauthorized dependency is denied.
- Provider-invented evidence IDs are denied.
- Progress changing between generation and publication causes revalidation or abstention.
- Catalog-only and inaccessible sources cannot produce evidence records.

## Current limitation

This contract does not claim that any private EPUB has been opened, parsed, indexed, or verified. The supplied bibliography is catalog metadata only until ingestion reports otherwise.
