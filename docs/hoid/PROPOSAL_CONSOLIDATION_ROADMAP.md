# Hoid proposal consolidation roadmap

## Decision

Stop creating overlapping feature proposals until the existing work is consolidated. The repository currently contains many open, draft Hoid PRs, including several stacked chains. A green isolated test suite is not evidence that a proposal is compatible with the application or with another proposal.

This document is a planning artifact only. It does not merge, close, retarget, rebase, or modify any existing branch or PR.

## Current evidence

The open-PR search on 2026-12-13 confirms these recent proposals:

- #629 reading recommendations
- #630 authenticated answer pipeline
- #631 vertical safe-answer flow
- #632 versioned reader progress and a PostgreSQL adapter
- #633 integration gates and authorized-answer JSON Schema

The same search shows earlier proposals for reading context, claim authorization, semantic spoiler assessment, source catalogs, and evidence provenance. Several older PRs are stacked on other PR heads rather than on `main`.

The application default branch remains the integration target. Before selecting code to port, inspect the current default-branch tree, package scripts, runtime constraints, and each candidate PR's complete diff and CI history. Do not infer compatibility from PR descriptions.

## Canonical capability map

| Capability | Candidate source | Required disposition |
|---|---|---|
| Identity and progress | #630, #632 and earlier progress PRs | One server-owned identity boundary and one versioned progress repository |
| Source catalog and ingestion | #547, #548 and source-boundary proposals | Metadata registry first; local-only EPUB ingestion; no extracted prose in Git |
| Evidence provenance and scope | #621–#628 and earlier evidence PRs | One evidence contract and one verifier; remove duplicate gates |
| Reading context | #626 | Compose only after progress and evidence contracts are selected |
| Claim support and spoiler checks | #627, #628, #534 | One whole-draft validation boundary; deterministic scope checks plus separately trusted semantic assessment |
| Recommendations | #629 | Consume verified catalog prerequisites and reader state; never grant evidence permissions |
| Answer orchestration/publication | #630, #631, #533 | One pipeline; provider cannot authenticate, authorize, validate or publish |
| API/UI integration | Expo application | Separate server boundary and client adapter; do not put secrets or trusted checks in the client |

This is a candidate map, not an approval or a statement that any PR is production-ready.

## Consolidation sequence

### Gate 0 — inventory (no code merge)
1. Capture the exact open PR list, head/base refs, stacked dependencies, changed paths and CI status.
2. Fetch complete diffs for candidates in the capability map.
3. Identify duplicate implementations, conflicting contracts, incompatible module formats and workflows that do not run in the repository's actual environment.
4. Record the chosen canonical source for each capability and the proposals that must be ported, superseded or left untouched.

### Gate 1 — establish one integration branch
1. Create a fresh integration branch from the then-current `main`.
2. Port the smallest coherent vertical slice; do not merge a stack of draft PRs wholesale.
3. Keep provider adapters behind ports and keep all authorization server-side.
4. Do not change `main` or existing PR branches.

### Gate 2 — source and progress foundation
1. Apply migrations to a disposable PostgreSQL instance in CI.
2. Test transaction isolation, compare-and-swap conflicts, reader isolation and idempotent retries against real PostgreSQL.
3. Verify source manifests and stable chapter locators from files actually accessible in the environment.
4. Keep source bytes and extracted prose local; commit only metadata, hashes, locators and original summaries whose claims are traceable.

### Gate 3 — end-to-end security
Required adversarial scenarios:
- two readers with overlapping work IDs;
- two editions or manifest revisions of one work;
- a cross-work question where one work is unauthorized;
- future-chapter evidence and a paraphrased/indirect spoiler;
- unsupported claims and fabricated evidence IDs;
- progress changing during generation;
- provider timeout, validator timeout and ambiguous publish result;
- duplicate requests and concurrent devices.

Every failure path must return no partial answer and no draft text. Logs must not contain source excerpts, prompts containing protected passages, or rejected spoiler content.

### Gate 4 — app integration and release
1. Add an Expo-facing client adapter only after the server API and auth boundary exist.
2. Keep provider credentials and trust decisions off-device.
3. Run the existing application checks plus Hoid integration and migration tests.
4. Promote a PR from draft only when all gates pass and the diff has been reviewed.

## Non-negotiable invariants

- Per-reader, per-work, per-edition and per-manifest progress is isolated.
- Chapter ordinals come from a verified edition-specific boundary map; chapter numbers are not assumed comparable across editions.
- Missing, stale, unverifiable or ambiguous evidence denies the entire answer.
- A provider's output is untrusted until every claim passes support and spoiler checks.
- Any change to progress after context capture invalidates the candidate answer.
- Publication is a host-side transaction that checks the exact progress revisions and an idempotency key.
- Recommendation ranking cannot widen authorization.
- No private EPUB bytes or copyrighted excerpts are committed or sent to external providers by default.

## Source catalog status

The user-reported inventory is a discovery catalog only. It does not prove that the EPUB bytes are mounted, readable, edition-identified, or parsed. The 17 titles reported for `cosmere.epub` and the seven reported Roshar volumes must remain in `declared` status until the actual files and manifests are inspected. The five main Roshar titles must not be guessed from memory.

## Exit criteria

Consolidation is complete only when one branch contains one coherent implementation, real PostgreSQL integration tests pass, source provenance is verified, adversarial end-to-end tests pass, the existing Expo app still builds, and the final PR has a reviewed diff. Until then Hoid is an architecture/prototype effort, not a production-ready reader assistant.
