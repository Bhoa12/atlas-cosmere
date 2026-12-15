# Hoid IA: consolidation plan and release gates

Status: architecture audit, 2026-12-15. This document is a coordination artifact, not a claim that the proposed runtime is deployed.

## Why consolidation is now the priority

The repository has accumulated multiple open draft PRs that implement overlapping versions of progress authority, answer orchestration, mobile gating, evidence authorization and provider isolation. More parallel contracts increase the chance of incompatible interfaces and make it difficult to identify the one path that actually protects a reader.

The root `package.json` on `main` is still an Expo application with only `start`, `android` and `ios` scripts. It does not declare a server runtime, backend test command, PostgreSQL client or migration runner. Therefore the open server-side PRs are proposals until merged, wired and exercised together.

## Canonical vertical path

Use one canonical path and adapt or close duplicate proposals only after maintainers compare their diffs:

1. **Transport** — authenticated HTTP boundary; client submits only the question and presentation preferences. Never accept reader identity, progress, evidence, provider selection or publication state from the request body.
2. **Identity and progress** — resolve reader identity from the authenticated session; load a server-owned progress snapshot with a monotonically increasing revision and verified edition/manifest identity.
3. **Source catalog and ingestion** — catalog membership is metadata only. An edition becomes usable only after its package/container is validated, its manifest and spine are normalized, and its reading units are deterministically identified.
4. **Evidence retrieval and authorization** — every evidence record is immutable and bound to work, edition, manifest digest, reading-unit ID/ordinal, source digest and provenance. Reject unknown, duplicate, malformed, unverified or future evidence.
5. **Provider port** — send only a bounded detached snapshot containing the minimum authorized context. Provider output is untrusted data; no provider SDK belongs in domain authorization code.
6. **Claim validation and spoiler assessment** — normalize claims, require exact claim-to-evidence accounting, verify entailment, and obtain a claim-level spoiler decision. Unknown, unsupported, indirect, cross-work or ambiguous risk means abstention. A review digest must bind the exact canonical claims and immutable evidence digests, not merely caller-controlled IDs.
7. **Publication** — re-check policy and use one database transaction to compare the expected progress revision and persist an idempotent published answer. A second read outside the transaction is not an atomic guarantee.
8. **Mobile** — call only the authenticated HTTPS gateway and render only a server-confirmed published envelope. Until that endpoint is deployed and verified, the legacy narrative path remains disabled.

## Existing proposal inventory (15 December 2026)

The following open PRs were visible during this audit. This list is a coordination snapshot, not an instruction to merge all of them.

| Area | PRs | Consolidation direction |
|---|---|---|
| Authenticated transport | #645, #638 | Keep one server HTTP boundary and one mobile client adapter; do not invent a deployment URL or auth implementation. |
| Canonical orchestration | #646, #647, #681 | Treat as one vertical flow. Preserve exact evidence bijection, canonical validated claims, post-review progress re-read and atomic publication. Resolve interface differences before selecting a canonical implementation. |
| Progress authority | #632, #685, #686 | Compare SQL implementation and command contract. Select one canonical schema/port; ensure revision checks and chapter-unit identity agree. Do not merge parallel progress models. |
| Spoiler/evidence security | #641, #642, #643, #679, #680 | Compose into the canonical orchestrator rather than creating multiple competing gates. Distinguish structural provenance checks from semantic correctness. |
| Provider isolation | #636, #682 | Reuse one hardened snapshot boundary. In-process freezing is not a sandbox against hostile code or a remote provider. |
| Mobile fail-closed | #683, #684 | Choose one screen change and one regression suite; avoid two independent replacements of the same legacy entry point. |
| Source catalog / EPUB | #635, #674, #675, #676 | Preserve metadata-only catalog declarations. Ingestion, normalized package validation, reading-unit identity and path/ZIP safety must be a single versioned pipeline. |
| Architecture documentation | #637, #640, #644 | Keep one current decision record and link historical proposals rather than maintaining competing descriptions. |

## Mandatory release gates

A release candidate is not production-ready until all gates below pass on the same commit:

- [ ] Root app build/typecheck and existing Expo checks pass.
- [ ] Node server tests run from documented root scripts.
- [ ] PostgreSQL migrations apply to a disposable database.
- [ ] Two independent database connections prove compare-and-swap behavior under concurrent progress updates.
- [ ] Auth tests prove the reader ID is derived only from the verified session.
- [ ] Request tests prove client-supplied progress, evidence, provider and publication fields are ignored/rejected.
- [ ] EPUB tests cover ZIP entry count/size limits, decompression limits, canonical path containment, malformed XML, manifest/spine validation and deterministic reading-unit IDs.
- [ ] Evidence tests bind each item to immutable source bytes by digest and verified provenance.
- [ ] Claim tests require a bijection between canonical claims and approved evidence.
- [ ] Spoiler tests include future-chapter, indirect, cross-work, ambiguous and adversarially phrased cases; any uncertain claim rejects the whole answer.
- [ ] Reviewer provenance is authenticated; a boolean or self-asserted reviewer response is insufficient.
- [ ] Review digest binds canonical claim content plus immutable evidence digests and policy version.
- [ ] Publication uses a single transaction with expected progress revision, idempotency key and server-confirmed result.
- [ ] Mobile renders only the published response envelope and has no provider secret or narrative fallback.
- [ ] Observability logs IDs, policy versions, digests and abstention reasons without logging copyrighted passages or secrets.

## Private bibliography and source handling

The user's declared private catalog remains the 17 titles listed for `cosmere.epub`, plus the five principal Roshar novels, `Danzante del Filo` and `Esquirla del amanecer`. These declarations do not prove that the EPUB bytes are present, parsed, or ingested. Do not mark a work or chapter as verified until the actual private file has been read and its edition/package structure validated.

Public release information is a separate metadata source. For example, Dragonsteel's 14 December 2026 announcement says the Tor edition of *The Fires of December* is available, and the official standalone page provides public description metadata. This must not silently add the work to the user's private-source inventory or authorize chapter-level answers.

Never commit complete EPUB text, long excerpts, extracted chapter bodies, or plot-derived test fixtures. Use metadata, structural identifiers, provenance digests and original summaries only when supported by accessible source evidence.

## Operational rule

Do not open another overlapping feature PR while the canonical path is unresolved. The next implementation task should be selected from a concrete failing integration gate, worked on in a branch based on the verified current `main`, and submitted as one small draft PR. Never merge automatically.
