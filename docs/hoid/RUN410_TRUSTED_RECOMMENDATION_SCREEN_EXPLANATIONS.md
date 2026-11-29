# Run 410 — trusted recommendation explanations in HoidScreen

## Purpose

Connect the spoiler-safe recommendation explanation contract to the real Hoid screen. Run 409 introduced deterministic outcome explanations, but the screen still composed separate ad-hoc messages and duplicated the ranking/presentation branch. Run 410 closes that gap without moving authorization into the UI.

## Changes

- Add `projectHoidCuratedPathRecommendationScreenOutcome` as a provider-neutral presentation composition.
- Require the in-process brand emitted by the trusted curated-path display projector.
- Apply the existing local preference ranker only after the trusted projection has passed its brand check.
- Return one fixed availability explanation plus the exact ranked items, or one generic verification-unavailable explanation.
- Reject forged, JSON-restored and stale/withheld projections through the existing projector capability.
- Reject invalid local preferences without claiming that recommendations are available.
- Wire the helper into both the conversation route and the curated-recommendation panel in `HoidScreen`.
- Preserve manual selection. No chapter target, navigation handoff or progress mutation is introduced.

## Security boundary

- The trusted screen port remains responsible for reloading the current signed catalogue, reviewer approvals, trust registry, evidence packages and authoritative per-work progress.
- The display projector remains responsible for revalidating the signed route plan.
- The reader preference ranker can only reorder or limit already-authorized display items.
- The new helper is presentation-only; it cannot create route eligibility or authorize narrative claims.
- The UI receives only the ranked display items and a fixed explanation. It does not receive hidden prerequisites, reviewer IDs, evidence IDs, chapter locators or progress fingerprints.
- Any unavailable, forged, serialized, stale or invalid-preference result maps to the same generic message.
- The user must still select a work manually. No EPUB is opened and no progress is changed.

## Tests

- Trusted projection + valid preferences produces an available explanation and the exact ranked items.
- Forged structural projection is withheld.
- JSON serialization/restoration loses the process-local capability and is withheld.
- Invalid preferences cannot produce an availability message.
- Static integration assertions confirm the screen uses the helper in both conversation and panel flows and removes the previous ad-hoc message branch.

All route, signature, evidence and rationale fixtures remain synthetic. No production reading path is added.

## Bibliography and content boundary

The metadata-only bibliography is unchanged. No EPUB/XHTML body, protected passage, locator or unreviewed narrative summary is copied or uploaded.

## Provider independence

The helper has no network access, provider SDK, model-specific request type or provider-specific response type. It composes existing host-owned contracts.

## Isolation

- Branch: `feat/hoid-ia-core-run410`
- Base: `feat/hoid-ia-core-run409`
- Draft PR; no auto-merge.
- `main` is not a target and receives no writes.
- Earlier branches and pull requests remain unchanged.
