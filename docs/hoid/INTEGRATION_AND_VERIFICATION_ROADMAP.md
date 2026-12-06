# Hoid IA: integration and verification roadmap

## Purpose

This document prevents isolated prototype branches from being mistaken for an integrated, tested system. The open Hoid pull requests are proposals until their dependencies are consolidated and validated together.

## Current repository boundary

The default branch currently exposes only a minimal README in the repository view. Earlier PR descriptions report missing test-runner configuration on `main`; verify the actual checkout and package manager before selecting a runner. Do not infer that a test command exists merely because a draft branch defines one.

## Integration order

1. **Inventory before implementation**
   - Record the exact head/base SHA, changed paths, dependencies, and validation status for each candidate PR.
   - Identify overlapping implementations of progress, source lifecycle, evidence authorization, and response filtering.
   - Select one canonical implementation per responsibility; do not merge parallel variants blindly.
2. **Establish executable baseline**
   - Confirm runtime, TypeScript version, package manager, and existing scripts from the repository.
   - Add the smallest compatible test runner and a lockfile in a dedicated PR.
   - Run baseline tests and type-check in CI before integrating safety logic.
3. **Consolidate pure contracts**
   - Canonical reading position: work ID + edition ID + manifest revision + resolved unit ordinal.
   - Source lifecycle: catalogued is not located; located is not parsed; parsed is not evidence-ready.
   - Evidence provenance and factual support are separate from spoiler authorization.
   - Provider adapters may propose content but may not set reader progress or authorize evidence.
4. **Wire one fail-closed answer path**
   - Resolve progress from a trusted manifest.
   - Retrieve only from available sources.
   - Validate evidence provenance and claim support.
   - Apply same-work and cross-work spoiler policy.
   - Generate through a provider port.
   - Validate every returned claim against the authorized evidence set.
   - Re-check the progress/manifest revision at publication; conflict means do not publish.
5. **Validate and release**
   - Run unit, adversarial, integration, and type-check suites.
   - Test unavailable EPUBs, ambiguous chapters, stale manifests, cross-work dependencies, empty evidence, hostile objects, provider-invented evidence IDs, and progress changes during generation.
   - Require CI green and human review before any merge. No automatic merge.

## Private bibliography and copyright boundary

Use the user-supplied Cosmere and Roshar titles as metadata-only catalogue entries until the corresponding files are actually available and processed. Never represent a catalogue entry as passage access. Store only necessary metadata, structural locators, and original summaries supported by verified evidence. Do not commit full EPUB text or substantial protected excerpts. If a passage cannot be retrieved and verified, abstain rather than reconstruct it.

## Definition of done for the next implementation PR

- One canonical implementation is selected and its dependency is explicit.
- Tests execute in CI and the exact command is documented.
- Denials are fail-closed and contain no spoiler-bearing explanation.
- Every factual answer claim has evidence IDs that resolve to verified, authorized evidence.
- Publication revalidates the reader checkpoint and manifest revision.
- The PR states what was tested and what remains unverified.
