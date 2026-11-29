# Run 411 — progress-aware reading catalogue overview

## Purpose

Make the distinction between resuming an existing work and manually discovering an unstarted work explicit in Hoid's reading UI, without inventing a cross-work reading order.

## Changes

- Add a provider-neutral metadata projection over the authoritative cursor progress snapshot and the verified edition manifests.
- Classify each catalogued work as in progress, completed, unstarted with verified chapter structure for progress tracking, or not chapter-trackable because segmentation is unverified.
- Bind the projection to the exact live progress revision and fingerprint. A stale or malformed snapshot produces a generic unavailable state.
- Display current chapter and completed-through boundary separately; chapter one never implies a completed chapter.
- Reject progress cursors that cross the first ambiguous numeric chapter boundary; partial manifests remain limited to the verified prefix.
- Sort all work lists alphabetically and explicitly state that discovery is not a canonical or editorially recommended reading order.
- Integrate the overview into HoidScreen as an informational, collapsible panel. It does not open a book, navigate to a chapter, change progress or call an AI provider.

## Security and source boundaries

- The projection uses only the metadata-only bibliography, the validated local progress ledger and the edition-bound reading manifests.
- It exposes no plot facts, summaries, prerequisites, evidence IDs, reviewer data, manifest IDs, EPUB locators, source text or provider payloads.
- A work with unverified segmentation is not presented as chapter-trackable. Partial manifests are labeled as partial, and ambiguous chapter positions are never guessed.
- A verified manifest describes structure only; it does not claim that the corresponding EPUB is currently imported or accessible locally.
- Explicit user-declared completion remains visible even if chapter segmentation for that work is unavailable.
- The panel is informational. Cross-work recommendations continue to require the separate signed editorial route catalogue and its evidence policies.
- No EPUB/XHTML body, protected passage or unreviewed narrative summary is copied or uploaded.

## Tests

- Empty catalogue progress and manifest-derived trackability counts.
- Separate in-progress, completed and unstarted groups.
- Current chapter versus completed-through boundary.
- Multiple active works without inferred cross-work order.
- Partial manifest coverage and unverified segmentation.
- Explicit completion for a work without chapter segmentation.
- Alphabetical ordering.
- Stale progress, malformed scope and invalid ledger rejection.
- Metadata-only output and screen wiring.

## Provider independence

The projection and UI component have no provider SDK, network client, model request type or provider response type. They consume host-owned progress and manifest contracts only.

## Validation

The dedicated workflow runs the new overview and screen integration suites, plus regressions for cursor context, reading manifests and reading-aware recommendations. It also runs strict TypeScript for the new projection and component, and the diff whitespace check. The run is not considered validated until all checks pass on the final HEAD.

## Isolation

- Branch: feat/hoid-ia-core-run411
- Base: feat/hoid-ia-core-run410
- Draft PR; no auto-merge.
- main is not a target and receives no writes.
- Earlier branches and pull requests remain unchanged.
