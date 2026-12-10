# Hoid integration roadmap

## Purpose

This document turns the current proposal backlog into an integration plan. It does not claim that open pull requests are part of `main`, and it does not authorize merging them automatically.

## Repository baseline

The application package currently exposes Expo scripts but no repository-wide Hoid test command. Hoid proposals therefore need explicit, reproducible test commands until a reviewed test harness is integrated.

The current open proposal set contains overlapping work in these areas:

- private-source catalog and source registry;
- EPUB metadata inspection and reading manifests;
- reader progress and immutable session snapshots;
- evidence scope, cross-work authorization, and spoiler policy;
- provider output normalization and answer orchestration;
- claim provenance, release decisions, and publication race handling;
- synthetic acceptance tests and CI.

The backlog is intentionally treated as a set of candidate implementations, not as a set of already integrated capabilities.

## Canonical ownership boundaries

| Boundary | Single responsibility | Must not own |
|---|---|---|
| Source registry | Stable work/source identifiers and source readiness | EPUB text extraction or spoiler decisions |
| EPUB adapter | Metadata, navigation and edition-scoped manifest | User progress or model prompts |
| Reader state | Completed position, edition and monotonic revision | Evidence retrieval |
| Authorization policy | Allow-list evidence by work, edition, manifest and progress | Model generation |
| Provider adapter | Translate provider requests/responses | Reading permissions or publication |
| Claim validator | Verify claim-to-evidence linkage and support | Trusting provider-supplied authorization |
| Spoiler evaluator | Evaluate direct and cross-work spoiler risk | Granting source access |
| Release coordinator | Recheck revision and atomically publish | Changing reading progress |

## Required integration order

1. **Contracts and source identity** — settle stable identifiers and schema versions before connecting adapters.
2. **EPUB manifest** — produce edition-specific chapter ordinals from verified navigation; unknown or ambiguous navigation remains unavailable.
3. **Reader state** — persist progress against the exact work, edition and manifest revision.
4. **Authorization** — filter candidates before provider invocation; missing metadata, stale revisions and cross-work permissions fail closed.
5. **Provider boundary** — normalize untrusted provider output into a narrow schema; provider output never grants permissions.
6. **Claim and spoiler review** — every factual claim must cite authorized evidence; semantic spoiler review is independent of structural validation.
7. **Atomic release** — compare the reader revision and publish in one transaction. A check followed by a separate write is insufficient.
8. **End-to-end acceptance** — test the complete chain with synthetic works and adversarial inputs before connecting private EPUBs.

## Merge gates

A candidate implementation is eligible for integration only when all of the following hold:

- its contract has one canonical owner and no duplicate implementation remains active;
- tests run from a documented command in a clean checkout;
- negative tests demonstrate fail-closed behavior;
- no private EPUB bytes or copyrighted passages are committed;
- source claims distinguish declared metadata from inspected files;
- provider replacement does not change authorization behavior;
- release-race tests exercise stale revisions and cancellation;
- the PR is reviewed against the current target branch and CI is green.

No proposal should be merged solely because its isolated tests pass. Integration tests must run against the combined canonical modules.

## Bibliography and private-source handling

The user-provided catalog remains a declared bibliography: the 17 listed works in `cosmere.epub`, plus the five main Roshar novels, `Danzante del Filo` and `Esquirla del amanecer`. A declared title is not proof that its EPUB bytes are present, inspected, or indexed.

Until a file is actually available and inspected, Hoid must not invent chapter identifiers, navigation, passages, summaries, or evidence. Store only source metadata and original, evidence-backed summaries. Never commit complete EPUB contents or long protected excerpts.

## Immediate next action

Stop adding parallel policy modules. Select one candidate per ownership boundary, inspect its actual diff and tests, then build a dedicated integration branch that composes the selected implementations. Keep all existing proposals untouched until their overlap and compatibility are reviewed.
