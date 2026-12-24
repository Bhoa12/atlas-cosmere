# Hoid IA — main runtime baseline audit

**Audit date:** 2026-12-23  
**Base commit:** `0bc019f1f98906f24aac7ebc3a9f658e42022f94`  
**Status:** verified repository baseline; no runtime behavior changed

## Executive finding

The audited `main` branch is still the Expo application shell. Its root `package.json` exposes only the Expo start/android/ios scripts and dependencies for Expo, React Native, React, safe-area context, Babel and TypeScript. The root `README.md` contains only the project heading. The audited baseline does not establish a server runtime, a workspace for `hoid-core`, a persistence layer, an EPUB ingestion pipeline, or an answer-release service.

Therefore, implementation claims made against draft branches must not be reported as capabilities of the product on `main`. A branch or PR existing is not evidence that its code is integrated, runnable, compatible, or passing CI.

## Verified baseline

Files read directly from the base commit:

- `package.json`: Expo 51 / React Native 0.74 application shell; scripts are `start`, `android`, and `ios`.
- `README.md`: one heading, `# atlas-cosmere`.

This audit intentionally makes no claim about private EPUB availability. The previously declared bibliography is a catalogue input only; it is not proof that EPUB bytes are present or structurally ingested.

## Integration rule

Before selecting any candidate implementation from a draft branch:

1. Fetch the exact branch head and compare its merge base with the current `main`.
2. Read its complete diff, tests, workflow definitions, and dependency assumptions.
3. Run its tests against the exact head commit; record the run URL and conclusion.
4. Check for duplicate authorities and incompatible contract versions.
5. Port or merge only one canonical implementation per responsibility.
6. Re-run the combined test suite on the integration branch.
7. Keep the candidate draft open until a vertical acceptance test passes.

Never infer PR numbers, CI results, source contents, or integration status from branch names or prior conversational reports.

## First production slice

The first end-to-end slice should be a synthetic, spoiler-safe vertical path, not a private-book ingestion claim:

- A server-owned reader identity and progress snapshot.
- A canonical work/edition/manifest identifier.
- A monotonic completed-unit frontier; an in-progress unit does not advance it.
- Synthetic evidence with explicit provenance and unit locators.
- A fail-closed authorization step before provider invocation.
- A provider-neutral adapter receiving only admitted evidence.
- Claim-to-evidence dependencies in the generated answer envelope.
- A final authorization check against the same progress revision immediately before atomic publication.

A progress revision change, missing evidence dependency, unknown manifest, cross-work evidence, unverified provenance, or future reading unit must reject publication. Rejected evidence payloads must never enter provider prompts, logs, traces, or error bodies.

## EPUB boundary

When structural ingestion is added, keep it separate from narrative retrieval:

1. Bounded ZIP validation.
2. Safe internal URI resolution.
3. XML parsing with DTD and external entities disabled.
4. Container and OPF interpretation.
5. EPUB 2 NCX and EPUB 3 navigation parsing.
6. Normalized reading-unit manifest with stable IDs.

The ingestion output should contain metadata and reading structure only. Do not commit book text, chapter excerpts, generated chapter summaries, or embeddings to the repository. Narrative evidence must remain unavailable until a source is explicitly admitted and its provenance and reading-unit mapping are verified.

## Required release evidence

A release report must distinguish these states:

- **Authored:** source code or tests exist on a branch.
- **CI verified:** the exact commit has a successful run.
- **Integrated:** the code is present on the candidate integration branch.
- **End-to-end verified:** the synthetic vertical test passes on that exact integration commit.
- **Production ready:** operational, security, migration, and deployment checks are also complete.

No state implies the next one.

## Safety and scope

This document adds no runtime behavior and does not change `main`. It does not import or reproduce copyrighted narrative text. All tests for the first vertical slice should use synthetic works, units, and evidence.
