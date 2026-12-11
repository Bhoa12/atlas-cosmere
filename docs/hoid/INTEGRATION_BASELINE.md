# Hoid integration baseline (2026-12-11)

## Purpose

This record prevents the Hoid proposal set from becoming a collection of parallel, incompatible implementations. It is an integration decision record, not a claim that the open pull requests are part of `main`.

## Observed repository baseline

The inspected `main` contains an Expo 51 / React Native 0.74 application. Its `package.json` exposes only the Expo start/platform scripts; it does not yet expose a Hoid test command or a server runtime. The inspected main commit is:

`0bc019f1f98906f24aac7ebc3a9f658e42022f94`

All proposals below remain separate until explicitly merged. An open PR, even one with passing isolated tests, is not production functionality.

## Proposal inventory and canonical responsibility

| Concern | Candidate(s) | Integration decision |
|---|---|---|
| Declared private bibliography | #559 | Canonical metadata catalog candidate. Keep every source in `declared` state until bytes and edition are inspected. |
| Test discovery / CI harness | #560 | Reuse as the single test discovery mechanism; avoid one-off workflow proliferation after consolidation. |
| Synthetic end-to-end orchestration | #558, #562, #563 | Use #558 as the orchestration candidate; #562/#563 are acceptance and hardening references to reconcile, not parallel runtime paths. |
| Chapter/work authorization | #576 | Canonical policy candidate. |
| Review integrity and spoiler gate | #578, #579 | Compose as separate checks; neither authenticates the reviewer nor proves semantic correctness alone. |
| Unified answer pipeline and input snapshot | #580, #581, #582 | Use #581 as the hardened composition candidate; #582 is its follow-up hardening. Do not copy the same modules into another runtime. |
| Cross-work authorization | #583, #584 | Reconcile overlapping policies. Prefer one canonical claim-dependency contract; do not merge both as independent policy engines. |
| Evidence provenance | #585 | Canonical metadata-only provenance candidate; it does not establish factual entailment or spoiler safety. |
| Transactional release | #574, #575 | Reconcile the SQL adapter and async coordinator with the orchestration candidate. A fake transaction test is not a real PostgreSQL concurrency test. |
| Earlier scope/provenance/provider boundaries | #557, #564–#568 | Treat as design/test references. Select one contract per responsibility during consolidation; do not create additional competing ledgers or gates. |

## Required integration sequence

1. **Catalog and source identity** — merge one catalog contract; source records remain declared until the private EPUB is actually available and inspected. Store no protected prose in Git.
2. **Reader state** — choose one versioned per-work progress/session contract. Progress must come from trusted persistence, never from model-generated context.
3. **Evidence authorization** — choose one chapter/edition/manifest policy and one cross-work dependency representation. Unknown works, unverified manifests, missing relations and future chapters deny by default.
4. **Provider boundary** — normalize provider output into a strict claim/evidence envelope. Provider output is untrusted data; provider SDKs must stay behind adapters.
5. **Independent review** — authenticate reviewer identity/provenance, bind the review to exact claims/evidence/progress, and require complete claim-level coverage. Unknown or uncertain review results deny.
6. **Atomic release** — re-read/lock the authoritative progress row and publish in the same transaction. Verify this against real PostgreSQL, including concurrent rewind, rollback and unknown commit outcomes.
7. **Application integration** — expose a server-owned Hoid API to Expo. The mobile client must not make spoiler authorization or final release decisions.

## Non-negotiable safety invariants

- A declared bibliography entry is not an inspected EPUB, a verified chapter manifest, or evidence.
- Every claim must cite known evidence; every evidence locator must resolve to an exact source revision and chapter.
- Permissions do not transfer between books by shared universe, chronology, character, or series relationship.
- Cross-work claims require explicit dependencies for every contributing work and a reviewed relation record.
- Semantic review must cover indirect implications, not only literal future-event mentions. If completeness cannot be established, abstain.
- Any change to claims, evidence, edition, manifest or progress invalidates the review receipt.
- Revalidate progress at the actual publication transaction boundary.
- Never commit EPUB bytes, extracted passages, full chapter text, or unsubstantiated summaries.

## Definition of an integration-ready vertical slice

A single reproducible Node 22 command must run the selected canonical modules together and demonstrate, with synthetic fixtures:

1. A supported answer with claim-level evidence is accepted.
2. A future-chapter evidence item is denied.
3. A cross-work claim with one missing grant is denied.
4. An indirect-spoiler review marked uncertain is denied.
5. Mutating claims or evidence after review invalidates the receipt.
6. A progress rewind between generation and publication prevents release.
7. A failed/unknown database commit is never reported as published.

The slice is not production-ready until the PostgreSQL concurrency test passes against a real database and reviewer provenance is authenticated.

## Current source limitation

The private `cosmere.epub` and Roshar EPUB bytes were not available during this repository audit. The user-provided bibliography is retained as declared catalog metadata only. No chapter counts, locators, narrative relationships, summaries, or source digests are inferred from titles.

## Working rule for subsequent changes

Until the vertical slice above exists, prefer integration, deduplication, and executable verification over adding another standalone policy module. All work remains on isolated branches and all PRs remain unmerged unless explicitly reviewed and approved.
