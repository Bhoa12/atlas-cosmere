# Hoid: consolidation and merge gates

## Purpose

This document turns the currently open Hoid proposals into a controlled integration sequence. It is an architecture and review plan, not evidence that any proposal has been merged or that private sources have been inspected.

## Repository baseline

The inspected `main` package manifest contains only the Expo application scripts and dependencies. It does not expose a Hoid test command or a Hoid runtime entry point. All Hoid work described below remains proposal code until merged.

## Canonical ownership

| Capability | Candidate to review first | Overlap / alternatives | Required acceptance evidence |
|---|---|---|---|
| Declared bibliography | #559 | #547, #548 | Exact inventory, stable IDs, all sources remain `declared` until bytes and metadata are verified |
| EPUB structural manifest | #549 | #550 | Deterministic spine/navigation manifest; no chapter-body extraction |
| EPUB inspection adapter | #550 | #549 | ZIP/XML adapter contract, traversal/resource limits, malformed archive tests |
| Reader progress | #554 | #553 | Exact work + edition + manifest binding; revisioned advance and rewind |
| Reading authorization | #576 | #555, #556, #565, #567 | One canonical policy; future chapter denied; cross-work access requires independent grant |
| Answer orchestration | #558 | #552 | Provider-neutral flow with evidence allow-list and independent review |
| Claim provenance | #568 | #557 | Every claim references evidence authorized for this request; semantic entailment remains separate |
| Release concurrency | #571, #572, #573 | #574, #575 | One release port; process-local adapter for tests; database adapter proven against real transactional storage |
| Test infrastructure | #570 | #560 | Deterministic discovery, nonzero exit on no tests, least-privilege CI |

This table identifies review candidates, not an instruction to merge every listed PR. Prefer one implementation per responsibility and close or supersede duplicates only after their useful changes have been reviewed and retained.

## Required integration order

1. **Catalog and source identity** — merge the metadata-only registry only after confirming every title and stable identifier. A declared source is not an inspected source.
2. **EPUB structure** — integrate structural manifest generation and the archive adapter. Do not persist chapter prose or upload private EPUB bytes.
3. **Progress** — bind reader state to a specific work, edition and verified manifest revision. Rewind must reduce the authorization frontier immediately.
4. **Authorization** — select one canonical chapter-scope policy. The default for unknown, cross-work, stale, or unverified evidence is deny.
5. **Retrieval and orchestration** — pass only authorized evidence to a provider-neutral generator. Providers must not be able to grant themselves access.
6. **Claim and spoiler review** — check evidence membership, factual support, and semantic spoiler risk as separate gates. Structural chapter filtering alone is not a semantic spoiler detector.
7. **Atomic release** — compare the exact progress revision and persist the answer in one transaction at the release boundary. A preflight re-read is not atomicity.
8. **Application integration** — expose the core to Expo only after the Node-level vertical slice and persistence adapter pass their acceptance suites.

## Merge gates

A proposal is not ready to merge until all applicable checks pass:

- It targets the intended base and has no unexplained dependency on an unmerged draft branch.
- The focused Node test command passes locally and in GitHub Actions.
- A composed test covers the adjacent upstream/downstream contracts, not only isolated unit tests.
- Failure, stale progress, rewind, malformed input, and unknown adapter outcomes fail closed.
- No secret, EPUB byte, copyrighted chapter text, or unsupported narrative assertion is committed.
- Documentation states precisely what the implementation does not guarantee.

For SQL release, fake transaction tests are insufficient. Add an integration test against a real PostgreSQL service that exercises concurrent progress updates, rollback, and commit uncertainty before claiming production-grade atomicity.

## Private-source handling

The user-declared bibliography is a catalog of intended sources only. Keep source state as `declared` until the actual EPUB is available and its metadata/navigation are inspected. Record fingerprints and structural metadata, not full copyrighted chapter text. Never invent chapter numbers, summaries, or evidence locators.

## Next implementation milestone

Build one end-to-end synthetic vertical slice from a declared work + verified synthetic manifest + reader progress snapshot through authorization, provider stub, independent claim/spoiler review, and atomic release. Its acceptance test must prove that a progress rewind between generation and publication prevents storage. Keep all fixtures synthetic; real narrative fixtures require verified private-source access and should not be committed.
