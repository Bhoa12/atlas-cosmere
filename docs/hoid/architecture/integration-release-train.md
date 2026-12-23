# Hoid integration release train

**Status:** proposal; no runtime behavior changed  
**Audit date:** 2026-12-23  
**Target:** `main` only after independent review and green required checks

## Why this document exists

The repository currently has many open, isolated Hoid pull requests. Several solve adjacent versions of the same concerns (progress trust, evidence authorization, response release, EPUB ingestion). Treating every draft as an additive feature would create overlapping policy layers and make it unclear which one is canonical.

This release train is an integration plan, not an assertion that the open branches are already integrated or mutually compatible.

## Non-negotiable invariants

1. The authenticated server, never the mobile client or model, supplies reader identity and authoritative progress.
2. Progress is scoped to reader + canonical work + edition + immutable manifest revision.
3. Only explicitly completed reading units advance the spoiler frontier. An opened/in-progress chapter is not complete.
4. Evidence must carry verified source admission, provenance, exact edition/manifest identity, scope, and a reading-unit locator.
5. The provider receives only authorized evidence. Rejected evidence payloads must not be copied into prompts, logs, traces, or error responses.
6. Every generated narrative claim must declare its evidence dependencies. Missing, ambiguous, unsupported, or unauthorized dependencies block the whole answer.
7. Immediately before publication, the server rechecks the exact progress revision used for authorization. A concurrent progress change invalidates the answer.
8. No private EPUB body text, excerpts, chapter summaries, or embeddings are committed to the repository.

## Canonical capability groups

| Capability | Existing review candidates | Integration decision |
|---|---|---|
| Source catalogue and admission | #839; earlier source-admission PRs | Select one canonical catalogue and one admission state machine. A declared title is not an ingested source. |
| EPUB structural ingestion | #831–#836 | Integrate in order: bounded ZIP → URI resolver → bounded XML/container/OPF → navigation parser → normalized manifest. Keep archive access allowlisted and metadata-only. |
| Trusted progress and CAS | #663, #685–#686, #757, #765, #783 | Select one progress aggregate and one monotonic compare-and-swap contract. Do not merge parallel progress ledgers as separate authorities. |
| Evidence authorization | #826, #837–#840 and earlier gates | Choose one canonical policy facade. Version-specific policies may remain test fixtures, not independent runtime gates with subtly different semantics. |
| Answer orchestration and release | #562, #619, #692, #760 and related contracts | Compose one vertical path. Provider output is untrusted; claim authorization and atomic release are mandatory. |
| Transport/mobile | #645 and #639 | Keep provider credentials and authorization on the server. The mobile app must not re-enable client-owned progress or direct provider calls. |

The PR numbers above are review pointers, not an instruction to merge them in numeric order. Some branches are stacked; inspect each PR's base/head and exact diff before selecting it.

## Required integration sequence

### Gate 0 — inventory and branch topology

- Record every open Hoid PR, head SHA, base branch/SHA, changed paths, CI state, and whether it is stacked.
- Detect duplicate exported APIs and overlapping files.
- Freeze new PRs that duplicate an existing capability until the canonical implementation is selected.
- Do not retarget or push to another contributor's branch as part of this audit.

### Gate 1 — source identity and structural manifest

- Establish canonical work IDs independently of localized display titles.
- Bind edition identity to a deterministic structural fingerprint.
- Parse EPUB container, OPF, spine and navigation with bounded, non-network parsers.
- Verify every referenced resource exists in the archive and has an allowed media type.
- Produce stable reading-unit IDs and explicit unit kinds (front matter, part, chapter, interlude, epilogue, back matter).
- Never infer chapter completion from spine position or file opening.

### Gate 2 — authoritative progress

- Authenticate the reader server-side.
- Persist completed unit IDs and a monotonic revision using an atomic expected-revision update.
- Bind progress to the exact edition and manifest fingerprint.
- Treat resets, edition migration, and manifest replacement as explicit audited transitions.
- Ensure PostgreSQL integer/revision mappings are lossless.

### Gate 3 — source admission and evidence

- Admit only structurally verified editions.
- Bind evidence records to source ID, edition ID, manifest revision, unit ID, provenance, review status, and scope.
- Keep public commentary, author Q&A, fan theories, and cross-work claims in separate quarantined source classes.
- Do not promote metadata-only source-watch entries into narrative evidence.

### Gate 4 — answer transaction

- Snapshot trusted progress once for the request.
- Retrieve candidate evidence, then authorize it before prompt construction.
- Require claim-level dependency declarations and independent validation; model self-attestation is insufficient.
- Recheck the progress revision and publish atomically. On conflict, discard the entire answer and restart from trusted state.
- Keep provider adapters replaceable and unaware of authorization policy internals.

### Gate 5 — mobile release

- Remove client-supplied progress as an authorization input.
- Keep API keys and provider credentials off-device.
- Render only server-published answer envelopes with evidence references and safe refusal states.
- Test stale progress, cross-work leakage, edition changes, retries, and concurrent requests end-to-end.

## Merge policy

A capability is eligible for integration only when all conditions hold:

- Its exact head SHA has a successful required CI run.
- Its base is the selected integration branch and its diff has been reviewed against that base.
- Contract tests pass against the canonical neighboring capability.
- No second implementation of the same authority is introduced.
- Security review confirms fail-closed behavior and no narrative leakage in diagnostics.
- A synthetic end-to-end test covers the full path from authenticated progress to atomic answer publication.

Do not merge drafts merely because their isolated unit tests pass. Do not merge a stack's child before its required parent, and do not assume a parent branch is safe solely because a child PR reports green CI.

## Current limitations

- The private `cosmere.epub` and Roshar EPUB bytes are not available in this audit environment; none were inspected or imported.
- The supplied 24-work bibliography remains a declared metadata catalogue, not proof of structural ingestion.
- Synthetic tests cannot establish semantic spoiler detection or factual coverage of the books.
- This document does not claim that authentication, PostgreSQL deployment, source review, semantic claim validation, or production publication is complete.

## Next measurable milestone

Produce one reviewed, green, synthetic vertical slice with a single canonical work and synthetic chapter units:

authenticated reader → verified manifest → persisted completed-unit frontier → admitted evidence → pre-provider authorization → claim-level validation → transactional progress-revision recheck → published answer.

Only after that slice passes should the team scale ingestion to the private 24-work catalogue.
