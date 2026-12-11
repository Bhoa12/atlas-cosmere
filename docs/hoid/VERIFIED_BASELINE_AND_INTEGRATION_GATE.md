# Hoid: verified repository baseline and integration gate

Date: 2026-12-11

## Why this document exists

Earlier progress notes referred to implementation files and pull requests that must not be treated as verified merely because they were named in conversation. This baseline records only what was independently confirmed against GitHub during this run.

## Verified observations

- Repository: `Bhoa12/atlas-cosmere`.
- Default branch: `main`.
- The repository is accessible and writable by the connected GitHub integration.
- `README.md` exists on `main`; its current content is only the project heading `# atlas-cosmere`.
- Requests for `package.json`, `src/hoid/core/modelProviderPort.cjs`, and `src/hoid/core/modelBoundarySnapshot.cjs` on `main` returned 404.
- Therefore, those paths are not currently verified as present on `main`. This check does not claim that no other files or branches exist.

## Consequence

Do not build on assumed PR numbers, commit hashes, test results, or source files from earlier progress summaries until they are independently fetched from GitHub. In particular, do not claim that a provider boundary or snapshot implementation is integrated.

## Recommended first implementation slice

Create a minimal, executable vertical slice on an isolated feature branch:

1. **Canonical request contract**: request ID, conversation ID, locale, response mode, bounded message list, and explicit reading-context revision. Reject unknown keys.
2. **Provider port**: one method, `generate(request, { signal })`, returning a normalized result. Keep vendor SDK types outside the core.
3. **Deterministic fake provider**: fixture-driven, no network, deterministic output, and controllable failures/timeouts.
4. **Safe boundary**: accept only plain JSON data; enforce byte, depth, node, string, and array limits; reject accessors, symbols, sparse arrays, cycles, and non-finite numbers. Document that JavaScript Proxy detection is runtime-specific and belongs in the Node adapter, not the portable domain contract.
5. **Claim/evidence envelope**: every factual claim must reference evidence IDs; evidence carries work, edition, manifest revision, chapter ordinal, and source locator. No source text is committed.
6. **Fail-closed publication gate**: validate reading revision and all evidence immediately before publication; any missing, stale, cross-work, or future dependency abstains.
7. **Tests**: unit tests for each contract plus end-to-end tests for allowed answer, future-chapter evidence, cross-work dependency, provider failure, malformed output, and progress changing during generation.
8. **Documentation**: threat model, data-flow diagram, provider adapter guide, and explicit limitations.

## Spoiler policy invariants

- Reading progress is per work and edition, never inferred from another work.
- Chapter ordering comes from a verified edition-specific manifest, not model-generated numbers.
- Unknown or ambiguous dependencies are blocked or answered with a spoiler-free clarification.
- A model's own assertion that content is safe is never sufficient evidence.
- A successful provider response is not publishable until independent validation succeeds.
- Do not store or commit copyrighted EPUB text. Store metadata, locators, hashes where appropriate, and original summaries supported by accessible source material.

## Acceptance criteria for the first vertical slice

- A clean checkout can run the documented test command.
- No vendor SDK is imported by domain/core modules.
- The fake provider proves the same contract as future real adapters.
- A reading-progress revision change during generation prevents publication.
- A response with one unauthorized dependency is wholly withheld.
- CI runs on the feature branch and reports an actual result before the PR is marked ready.

## Source availability

The user's stated EPUB bibliography is retained as a catalog of intended sources. The EPUB bytes were not available for inspection in this run. No chapter structure, passage, summary, or narrative relationship has been inferred from unavailable files.
