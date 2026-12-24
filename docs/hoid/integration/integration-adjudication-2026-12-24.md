# Hoid integration adjudication — 2026-12-24

## Purpose

Record an evidence-based integration decision for the existing open Hoid proposals. This document adds no runtime implementation and does not change or retarget any existing branch or pull request.

## Baseline observed

The repository `main` currently contains the Expo 51 / React Native 0.74 application shell. Its root README contains only the project title, and its package manifest contains the Expo application scripts and dependencies. The reviewed mainline does not itself demonstrate a deployed Hoid answer service.

The private bibliography remains a declared catalogue only. No private EPUB bytes, navigation documents, chapter text, or extracted passages were available to this audit. No work is marked ingested or narratively searchable by this document.

## Canonical responsibility map

| Responsibility | Existing proposal | Integration decision |
|---|---|---|
| Request orchestration | PR #829 | Candidate top-level application service: resolve trusted context, authorize retrieval, call provider, verify claims, then request publication. |
| Source admission | PR #843 | Upstream gate. Admission is not equivalent to reader authorization. |
| Claim/evidence contract | PR #845 and PR #820 | Reconcile their schemas before integration; keep one canonical claim envelope and one policy decision format. |
| Reading/authorization snapshot | PR #847 | Use as the complete immutable generation fence, including reader, work, edition, manifest, progress, policy, catalogue and evidence-set revisions. |
| Durable atomic publication | PR #817 | Use as the persistence port. Its compare-and-publish operation must perform the final trusted scope/revision check and insert in one database transaction. |
| Executable vertical-slice test | PR #799 (stacked on PR #798) | Useful composition acceptance test, but it is not based on main and must not be treated as mainline CI evidence until its base chain is reviewed and made reproducible. |
| PostgreSQL evidence isolation | PR #814 and related RLS proposals | Required for production evidence access; verify the exact runtime-role/RLS workflow and migration lineage before selecting a canonical branch. |

## Publication fence composition

PR #847 and PR #817 are complementary, not interchangeable:

1. Capture the PR #847 immutable reading/authorization fence from trusted server-side state before retrieval.
2. Pass only admitted opaque evidence handles to the provider adapter.
3. Verify every generated claim against the exact authorized evidence grant.
4. Call the PR #817 publisher with server-derived reader/work/edition scope and revision tokens.
5. Inside one durable transaction, re-read authoritative state, compare all relevant revisions and grant validity, and persist the complete response only if every check succeeds.
6. Return publication metadata only after commit. Never stream or disclose the candidate before commit; discard it on any denial or transaction failure.

A pure in-memory fence is a consistency check, not a transaction. A publisher that merely trusts caller-supplied revisions is not atomic. The production adapter must bind the evidence-set digest or exact evidence-grant revision to the same transaction.

## Required reconciliation before merge

- Select one canonical schema for work/book identifiers, edition identifiers, chapter ordinals, progress revisions, catalogue revisions, source-policy revisions, evidence-index revisions and evidence grants.
- Resolve naming differences between `bookId` / `workId`, `sourceCatalogRevision` / `catalogRevision`, and `evidenceSetDigest` / `evidenceIndexRevision` without silently dropping a security dimension.
- Verify that claim verification receives the same opaque evidence grant that retrieval authorized; caller-supplied evidence IDs must not create authority.
- Ensure all provider adapters receive only authorized evidence and cannot set reader identity, progress, policy revisions, or publication authority.
- Run one Node.js 22 integration suite against the reconciled canonical modules, plus live PostgreSQL concurrency/RLS tests.
- Exercise races: progress advances, policy changes, source quarantine changes, edition changes, evidence grant revocation, provider failure, verification denial, database rollback, duplicate request and retry.
- Require a clean build/test result on the exact candidate merge commit. A successful focused workflow on a PR head is not proof that the combined mainline composition works.

## Source and spoiler rules

- Private EPUB ingestion remains metadata/structure-only until the actual files and their navigation documents are available and verified.
- No copyrighted full text, excerpts, chapter summaries copied from external sources, or embeddings of quarantined material may be added by this integration work.
- Public Arcanum Q&A remains identifier-only and globally quarantined; derivatives inherit quarantine.
- Cross-work claims require an explicit spoiler scope independent of the current book's local chapter frontier.
- Distinguish confirmed facts, interpretations, theories and unknowns. Unknown must not be converted into a factual claim.

## Current verification snapshot

- PR #847 exact head `34071a502782f176ab36f6eba7b3d4f86b82f480`: GitHub Actions run #6 completed successfully.
- PR #847 remains a draft against `main`.
- PR #817 remains a separate draft against `main`; it provides the transactional publisher port absent from PR #847.
- PR #829 remains a draft against `main`; its own description states that production authentication, EPUB ingestion, semantic spoiler detection, PostgreSQL/RLS and deployed provider integration are not included.
- PR #799 is a stacked draft based on PR #798, not on `main`.

This is a review snapshot, not an assertion that any proposal has been merged or that the production system is complete.

## Decision

Do not create another copy of the fence, claim gate, or orchestrator. The next implementation should be a single reconciled integration branch that imports the selected modules through a stable contract and proves the full authorization-to-commit path. Until then, keep all current proposals isolated and unmerged.
