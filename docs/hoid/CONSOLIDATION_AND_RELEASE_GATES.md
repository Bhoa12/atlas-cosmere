# Hoid IA: consolidation plan and release gates

Status: architecture audit, 2026-12-15. This document is a coordination artifact, not a claim that the proposed runtime is deployed.

## Why consolidation is now the priority

The repository has accumulated multiple open draft PRs that implement overlapping versions of progress authority, answer orchestration, mobile gating, evidence authorization and provider isolation. More parallel contracts increase the chance of incompatible interfaces and make it difficult to identify the one path that actually protects a reader.

The root `package.json` on `main` is still an Expo application with only `start`, `android` and `ios` scripts. It does not declare a server runtime, backend test command, PostgreSQL client or migration runner. Therefore the open server-side PRs are proposals until merged, wired and exercised together.

## Canonical vertical path

1. **Transport:** authenticated HTTP boundary. The client submits only the question and presentation preferences; it cannot set reader identity, progress, evidence, provider or publication state.
2. **Identity and progress:** derive reader identity from the authenticated session; load a server-owned progress snapshot with revision and verified edition/manifest identity.
3. **Source catalog and ingestion:** catalog membership is metadata only. An edition becomes usable only after its package/container is validated, its manifest and spine normalized, and its reading units deterministically identified.
4. **Evidence retrieval and authorization:** bind each immutable evidence record to work, edition, manifest digest, reading-unit ID/ordinal, source digest and provenance. Reject unknown, duplicate, malformed, unverified or future evidence.
5. **Provider port:** send only a bounded detached snapshot. Provider output remains untrusted; no provider SDK belongs in domain authorization code.
6. **Claim validation and spoiler assessment:** normalize claims, require exact claim-to-evidence accounting, verify entailment and obtain claim-level spoiler decisions. Unknown, unsupported, indirect, cross-work or ambiguous risk means abstention. The review digest binds canonical claims and immutable evidence digests, not caller-controlled IDs alone.
7. **Publication:** re-check policy and use one database transaction to compare the expected progress revision and persist an idempotent published answer. A second read outside the transaction is not atomic.
8. **Mobile:** call only the authenticated HTTPS gateway and render only a server-confirmed published envelope. Until that endpoint is deployed and verified, the legacy narrative path remains disabled.

## Existing proposal inventory (15 December 2026)

This is a coordination snapshot, not an instruction to merge every proposal.

| Area | PRs | Consolidation direction |
|---|---|---|
| Authenticated transport | #645, #638 | Keep one server HTTP boundary and one mobile client adapter. |
| Canonical orchestration | #646, #647, #681 | Treat as one vertical flow; preserve exact evidence bijection, canonical validated claims, post-review progress re-read and atomic publication. Resolve interface differences before selecting one implementation. |
| Progress authority | #632, #685, #686 | Compare SQL implementation and command contract. Select one canonical schema/port; align revisions and reading-unit identity. |
| Spoiler/evidence security | #641, #642, #643, #679, #680 | Compose into the canonical orchestrator. Structural provenance is not semantic correctness. |
| Provider isolation | #636, #682 | Reuse one hardened snapshot boundary. In-process freezing is not a sandbox against hostile code or a remote provider. |
| Mobile fail-closed | #683, #684 | Choose one screen change and regression suite; avoid competing replacements of the same entry point. |
| Source catalog / EPUB | #635, #674, #675, #676 | Keep metadata-only declarations. ZIP safety, normalized package validation and deterministic reading-unit identity must form one versioned pipeline. |
| Architecture documentation | #637, #640, #644 | Maintain one current decision record and link historical proposals. |

## Mandatory release gates

A release candidate is not production-ready until all gates pass on the same commit:

- [ ] Root app build/typecheck and existing Expo checks pass.
- [ ] Node server tests run from documented root scripts.
- [ ] PostgreSQL migrations apply to a disposable database.
- [ ] Two independent database connections prove compare-and-swap under concurrent progress updates.
- [ ] Authentication tests prove reader ID is derived only from the verified session.
- [ ] Request tests reject or ignore client-supplied progress, evidence, provider and publication fields.
- [ ] EPUB tests cover ZIP entry/size limits, decompression limits, canonical path containment, malformed XML, manifest/spine validation and deterministic reading-unit IDs.
- [ ] Evidence records bind to immutable source bytes by digest and verified provenance.
- [ ] Claim tests require a bijection between canonical claims and approved evidence.
- [ ] Spoiler tests cover future-chapter, indirect, cross-work, ambiguous and adversarially phrased cases; uncertainty rejects the whole answer.
- [ ] Reviewer provenance is authenticated; a boolean or self-asserted reviewer response is insufficient.
- [ ] Review digest binds canonical claim content, immutable evidence digests and policy version.
- [ ] Publication uses one transaction with expected progress revision, idempotency key and server-confirmed result.
- [ ] Mobile renders only published response envelopes and contains no provider secret or narrative fallback.
- [ ] Logs retain IDs, policy versions, digests and abstention reasons without logging copyrighted passages or secrets.

## Private bibliography and source handling

The user's declared private catalog remains the 17 titles listed for `cosmere.epub`, plus the five principal Roshar novels, `Danzante del Filo` and `Esquirla del amanecer`. These declarations do not prove the EPUB bytes are present, parsed or ingested. Do not mark a work or chapter verified until the actual private file has been read and its edition/package structure validated.

Public release information is separate metadata. Dragonsteel's 14 December 2026 announcement says the Tor edition of *The Fires of December* is available; the official standalone page provides public description metadata. This must not silently add the work to the user's private-source inventory or authorize chapter-level answers.

Never commit complete EPUB text, long excerpts, extracted chapter bodies or plot-derived test fixtures. Use metadata, structural identifiers, provenance digests and original summaries only when supported by accessible source evidence.

## Operational rule

Do not open another overlapping feature PR while the canonical path is unresolved. Select the next implementation task from a concrete failing integration gate, work on a branch based on verified current `main`, and submit one small draft PR. Never merge automatically.
