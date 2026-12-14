# Hoid IA — consolidation-first audit

## Purpose

This document records the integration decision for the current Hoid proposal backlog. It deliberately adds no runtime behavior and does not claim that private EPUBs have been ingested.

## Repository observations

- The application manifest currently exposes Expo/React Native scripts only; it does not define a root test command, backend command, database migration command, or production build pipeline.
- The open pull-request search for this repository returns a large proposal set spanning EPUB parsing, cataloguing, progress persistence, evidence authorization, model adapters, semantic spoiler review, HTTP boundaries, and publication.
- Several proposals describe overlapping or sequential layers. Treating every draft as independently mergeable would create a fragmented runtime and make it difficult to identify the canonical implementation.
- A title in a pull request, a test file in a branch, or a proposed workflow is not evidence that the feature is merged, deployed, or has passed CI.

## Decision: stop adding parallel feature branches until the vertical slice is consolidated

The next engineering objective is not another isolated parser or policy module. It is to select and integrate one coherent, testable path through the existing proposals.

No existing branch or pull request is modified by this document.

## Recommended integration order

1. **Establish the baseline**
   - Record the exact default-branch commit.
   - Inventory all open Hoid PRs, their head/base refs, changed paths, dependencies, checks, and mergeability.
   - Identify duplicate implementations and choose one canonical owner for each contract.
2. **EPUB structural ingestion**
   - Safe ZIP/container reader.
   - OPF metadata, manifest, and spine.
   - EPUB 3 Navigation and EPUB 2 NCX.
   - Reading-unit classification.
   - Run the complete parser suite against synthetic EPUB fixtures, including malformed ZIP/XML, path traversal, duplicate entries, fragment links, nested navigation, and non-linear spine items.
3. **Authoritative progress**
   - Persist reader identity, source edition, completed units, skipped units, and a monotonic revision.
   - Never infer that earlier units were read merely because a later unit was marked complete.
   - Verify compare-and-swap behavior against a real PostgreSQL instance, including concurrent updates and rollback.
4. **Evidence authorization**
   - Bind each evidence locator to source, edition, unit, reader, and progress revision.
   - Snapshot untrusted inputs before authorization.
   - Reject unknown, stale, duplicate, or out-of-frontier evidence.
5. **Answer pipeline**
   - Keep model-provider input separate from trusted authorization state.
   - Validate claim-to-evidence provenance.
   - Run deterministic frontier checks and semantic spoiler review.
   - Re-check the progress revision and release authorization inside the same transaction that publishes the answer.
6. **Client and deployment**
   - Remove client-side provider credentials and local answer fallbacks.
   - Authenticate the reader server-side.
   - Keep provider adapters behind a narrow port.
   - Add deployment, secret-management, observability, and recovery documentation.

## Non-negotiable safety invariants

- Unknown or unavailable source passages are not represented as consulted evidence.
- Catalog membership does not imply ingestion or verification.
- Chapter order is edition-specific and comes from the parsed reading structure; navigation labels alone are not authoritative proof of content.
- A reader's progress is per work and edition. Cross-work questions require independent authorization for every involved work.
- A response is withheld if any claim lacks authorized evidence, if semantic review is missing/uncertain/unsafe, or if progress changes before atomic release.
- Model output is untrusted. A model cannot grant itself access, revise reader progress, or waive spoiler policy.
- Private EPUB bytes and full copyrighted text must not be committed, logged, or sent to a provider by default. Persist only necessary metadata, structural identifiers, provenance, and original summaries supported by accessible source material.

## Acceptance gates for the first usable vertical slice

A release candidate is not ready until all of the following are demonstrated in one integration environment:

- One real, user-supplied EPUB is parsed locally; only metadata and structural output are retained.
- The manifest can be reproduced for the same edition and changes predictably for a changed edition.
- Progress is stored and read from PostgreSQL, not client-supplied claims.
- Evidence retrieval is bounded by the authoritative progress frontier.
- Every answer claim has provenance.
- Spoiler review is fail-closed and bound to the exact claims and progress revision.
- A concurrent progress update between generation and publication prevents release.
- Provider substitution does not change authorization behavior.
- CI runs unit, integration, and adversarial tests from a clean checkout.

## Current limitation

This audit did not access the user's private EPUB bytes and did not execute the repository's test suites. The repository manifest inspected for this audit does not expose a root test script or backend/database runtime command. Therefore no claim is made that EPUB ingestion, PostgreSQL, authentication, or safe answer publication is operational.

## Next action

Perform a PR-by-PR dependency and overlap audit, then select a single canonical vertical slice. Do not create another overlapping implementation until the current proposal set has been reconciled.
