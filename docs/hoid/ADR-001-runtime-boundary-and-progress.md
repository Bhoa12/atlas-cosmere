# ADR-001: runtime boundary and authoritative reading progress

- Status: Proposed
- Date: 2026-12-12
- Decision owners: Hoid maintainers
- Scope: current Expo/React Native application and future provider-neutral Hoid service

## Context verified on `main`

The current application is an Expo 51 / React Native 0.74 application. The checked-in `package.json` has no Hoid server, persistence, test, or build scripts.

The current `src/screens/HoidScreen.tsx`:
- accepts a provider API key in the mobile UI;
- calls `https://api.openai.com/v1/chat/completions` directly;
- hard-codes a provider model identifier;
- constructs a system prompt from a comma-separated list of boolean `librosLeidos` keys;
- has a local fallback containing narrative assertions and book-specific checks.

The current `src/context/CosmereContext.tsx` stores `librosLeidos` as booleans and `capituloActualPorLibro` as numbers. Its initial state marks `tfe` and `twok` as read and seeds chapter numbers. These defaults are demo state, not authenticated reader progress or verified chapter manifests.

These observations are from the files on `main`; they are not claims about unmerged proposal branches.

## Decision

Do not let the mobile screen or an LLM prompt authorize narrative disclosure.

Introduce a provider-neutral Hoid application service behind a narrow transport boundary. The mobile app sends a question plus a reader-session identifier; it must not send provider credentials or be trusted to assert its own authorization.

The service must obtain authoritative progress from a server-side progress port and resolve it against a verified, edition-specific chapter manifest. Until that infrastructure exists, the production answer path must abstain from Cosmere-specific factual answers rather than treating demo defaults, book-level booleans, or unknown chapter identity as permission.

### Required request context

A canonical reader-progress record must include:
- stable `workId`;
- exact `editionId`;
- verified `manifestRevision`;
- non-negative `completedChapterOrdinal`;
- monotonic `progressRevision`;
- authenticated `readerSessionId`.

Unknown, missing, duplicate, stale, or contradictory fields fail closed. A boolean “book read” flag cannot be converted into a chapter ordinal unless a verified manifest and explicit completion event establish the terminal ordinal.

### Provider boundary

Define a provider-neutral port such as `generate(draftRequest)` and keep provider SDKs, model names, API keys, retries, and wire formats inside server-side adapters. The mobile application must never contain a production provider secret. Provider output is untrusted data and must pass strict schema validation before use.

### Answer release sequence

1. Authenticate the reader session.
2. Load an authoritative, immutable progress snapshot.
3. Resolve the requested work and exact edition against a verified manifest.
4. Retrieve only evidence inside the authorized per-work chapter scope.
5. Reject the entire evidence batch if any record is out of scope or malformed.
6. Generate a structured draft through a provider adapter.
7. Validate every claim against the exact admitted evidence IDs.
8. Apply semantic entailment and cross-work spoiler review. Missing or uncertain dependency metadata means abstention.
9. Re-read or transactionally compare the authoritative progress revision at release. If it changed, discard the draft and restart authorization.
10. Publish only the exact immutable answer envelope that passed all gates.

A prompt instruction is never a security boundary. A chapter-number comparison alone is not cross-work spoiler analysis.

## Private-source catalogue boundary

The user-declared bibliography is a provisional catalogue only. It comprises the 17 titles listed for `cosmere.epub` and seven Roshar items (five main novels plus *Danzante del Filo* and *Esquirla del amanecer*). The five Roshar novel titles, file bytes, editions, chapter structures, and source fingerprints must not be inferred from this declaration.

No source may be marked byte-verified, parsed, indexed, or chapter-verified until the actual private EPUB is accessible and its metadata/structure has been inspected. Store metadata, locators, and original evidence-backed notes only; do not commit full copyrighted text.

## Consolidation policy for open proposals

Many Hoid pull requests are open drafts on separate branches. An open draft is not part of `main`, and similarly named components on different branches must not be assumed to compose.

Before merging or stacking further implementation:
- inventory every candidate PR, base, head SHA, changed paths, and CI result;
- select one canonical implementation for each contract;
- resolve overlapping or superseded proposals explicitly;
- integrate in dependency order through a single reviewed stack;
- run focused tests, the complete available test suite, and the Expo TypeScript/build checks;
- do not mark a gate complete based only on a workflow file existing.

This ADR is intentionally documentation-only. It does not merge, rewrite, close, or modify any existing branch or pull request.

## Acceptance gates

- [ ] Replace demo progress defaults with an explicit uninitialized/onboarding state.
- [ ] Persist progress and expose an authenticated server-side progress revision.
- [ ] Verify EPUB bytes, edition identity, and chapter manifest before enabling chapter-scoped retrieval.
- [ ] Remove direct provider calls and provider credentials from the mobile screen.
- [ ] Implement provider-neutral server adapters and strict output contracts.
- [ ] Integrate chapter authorization, claim/evidence validation, semantic entailment, and cross-work spoiler review in one canonical pipeline.
- [ ] Implement transactional/compare-and-swap release against the current progress revision.
- [ ] Add hostile-input, rewind/concurrency, cross-work, and end-to-end tests.
- [ ] Demonstrate CI and application build success from the exact proposed head commit.

## Consequences

The immediate user-visible behavior may be more conservative until the service and verified catalogue exist. This is intentional: a refusal is preferable to a spoiler caused by demo progress, an unknown edition, or an unverified dependency.

This ADR does not claim that any of the acceptance gates are already implemented.
