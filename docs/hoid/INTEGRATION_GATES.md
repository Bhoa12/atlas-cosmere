# Hoid integration gates

## Purpose

This document defines the merge and runtime gates for assembling the existing Hoid proposals. It is an integration contract, not a claim that the listed services are already deployed.

## Non-negotiable invariants

1. **Server-owned identity:** never accept a reader identifier from a client request as authentication.
2. **Per-work frontier:** progress is keyed by reader, stable work ID, edition ID and manifest version. One work's progress never authorizes another.
3. **Fail closed:** missing, stale, malformed or unverifiable progress/evidence blocks generation and publication.
4. **Evidence before generation:** the provider receives only metadata and evidence already authorized for that reader and work frontier.
5. **Claim-level traceability:** every material factual claim references one or more immutable evidence IDs and an exact work/chapter range.
6. **No provider authority:** model adapters cannot authenticate, read unrestricted corpora, approve claims, change progress or publish.
7. **Atomic release:** publication is conditional on the exact progress revision used to build the context still being current.
8. **Private-source hygiene:** EPUBs and extracted copyrighted text stay out of Git. Store only permitted metadata, reading structure and original, evidence-backed summaries.

## Canonical request lifecycle

`authenticate -> readProgressSnapshot -> resolveWorks -> authorizeFrontiers -> retrieveEvidence -> generateDraft -> validateClaims -> revalidateProgress -> publishIfRevisionMatches`

Any error, timeout, unknown verdict, missing evidence, unsupported claim, changed revision or ambiguous publish result terminates with no user-visible answer. Do not retry publication blindly; use an idempotency key and query the publication receipt.

## Canonical progress key

`(readerId, workId, editionId, manifestVersion)`

The progress value contains a monotonically increasing revision and a validated reading frontier. Chapter numbering must come from the edition-specific manifest; do not infer chapter equivalence across editions. Explicit correction/rewind is a separate audited operation, not an ordinary progress update.

## Evidence contract

An evidence locator is metadata only: `evidenceId`, `workId`, `editionId`, `manifestVersion`, `chapterStart`, `chapterEnd`, `contentDigest`, and `provenanceStatus`. A locator is not proof by itself. The evidence registry must verify its immutable record and bind it to the authenticated reader's authorized frontier before retrieval.

Never place raw EPUB passages in logs, test fixtures, CI artifacts, prompts unrelated to an authorized request, or repository commits. Tests use synthetic identifiers and synthetic summaries.

## Integration order and acceptance gates

### Gate A — progress persistence
- Apply migrations to an ephemeral PostgreSQL instance in CI.
- Test reader/work/edition isolation, compare-and-swap revision updates, rollback, duplicate requests and concurrent writers.
- Verify that stale writes return a typed conflict and do not mutate the stored row.

### Gate B — evidence registry and retrieval
- Verify provenance, digest, manifest and chapter range server-side.
- Reject unknown or revoked evidence.
- Prove retrieval cannot return a chapter beyond the frontier, including when a search index returns over-broad candidates.

### Gate C — answer orchestration
- Compose authentication, progress, authorization, retrieval, provider adapter, claim validation and conditional publication.
- Test at least two readers and two works in the same scenario.
- Inject progress changes between retrieval, generation and publication; publication must fail.

### Gate D — semantic spoiler evaluation
- Treat model-based assessment as advisory, never as the sole authorization mechanism.
- Unknown/uncertain semantic verdicts block release.
- Maintain adversarial tests for indirect disclosures, aliases, summaries, cross-work implications and answers that reveal a future event without naming it.

### Gate E — recommendations
- Recommendations may rank only entries in a verified reading-order graph.
- A recommendation explanation must itself pass the same claim/evidence and spoiler gates.
- Missing or cyclic dependencies make the affected recommendation unavailable, not guessed.

### Gate F — application integration
- Keep the existing Expo app runnable.
- Add a provider-neutral application service boundary; UI code must not call model providers or unrestricted retrieval directly.
- Add end-to-end tests through the same public service boundary used by the app.

## Pull-request discipline

The repository currently has multiple open Hoid proposals. Before merging, maintainers must inspect their actual diffs and dependency graph, select one canonical implementation per responsibility, and close or retarget superseded proposals deliberately. Do not merge a stack of overlapping prototypes merely because each has a green isolated test.

Each integration PR must state:
- exact base and head commit;
- migrations and rollback strategy;
- tests executed (including real PostgreSQL integration tests);
- files/data intentionally excluded;
- known limitations and operational controls.

## Definition of operational readiness

Hoid is not production-ready until all gates pass in CI, migrations are exercised against PostgreSQL, source manifests are verified against the private EPUB editions, authorization is enforced server-side, and a complete adversarial end-to-end suite demonstrates zero partial publication on failure.
