# Run 479 — HoidScreen adapter implementation contract

## Status

Design contract for the next implementation slice. This document does not claim that the recommendation service is wired into HoidScreen.

## Boundary

The screen is a renderer and interaction host, not an evidence authority. It may receive only a presentation value produced by the trusted application adapter after the recommendation service has authorized every claim against the current reading context.

The adapter must not accept provider-authored prose, raw editorial assignments, evidence-runtime instances, EPUB locators, or caller-supplied progress as authorization inputs.

## Proposed view model

The UI-facing value is deliberately narrow:

- stable opaque recommendation key;
- reviewed display heading and rationale text;
- already-authorized citation labels (work title and chapter label only);
- an opaque action token that is meaningful only to the host adapter;
- the progress revision/fingerprint to which the value is bound.

Do not expose claim IDs, evidence IDs, reviewer metadata, source paths, raw locators, internal digests, or source text to React components.

## Freshness and actions

Before rendering a stored recommendation and again before handling its action, the host adapter must refresh authoritative progress and revalidate the complete source-aware result. A revision or fingerprint mismatch invalidates the whole recommendation; do not partially retain its rationale or citations.

An action token is not a navigation URL and does not grant evidence access. Chapter navigation remains a separate handoff that must revalidate the edition manifest, exact TOC locator, unit ordinal, chapter number, and current cursor immediately before the reader resolves it. The current Atlas host's lack of a dedicated chapter-reader route must be respected; do not substitute a catalogue/detail modal or mutate progress.

## Abstention behavior

Return a neutral unavailable state when any of these hold:

- production editorial or assignment registries are incomplete;
- no authorized recommendation exists;
- progress cannot be refreshed;
- any source is outside the selected work scope or completed-through watermark;
- the result is stale, malformed, or fails provenance validation.

Never fall back to provider text or display a partially authorized multi-work recommendation.

## Required tests for the implementation PR

1. Only a trusted adapter-produced view model is renderable.
2. Provider-shaped objects and accessor-backed objects are rejected without invoking accessors.
3. A progress revision change invalidates both display and action.
4. A changed work scope invalidates the complete result.
5. The open chapter is not treated as completed.
6. Cross-work output requires every selected work and no outside work.
7. No raw locator, evidence ID, claim ID, or reviewer field appears in the view model.
8. Missing production records yield neutral abstention.
9. Navigation action revalidates exact edition/TOC metadata and does not write progress.
10. No reader route means no “open chapter” control is emitted.

## Source and copyright constraints

Use bibliography and edition/navigation metadata as source catalogue only. Editorial summaries must be original, reviewed, and supported by accessible source passages. If a private EPUB or passage is unavailable, do not assert it was consulted and do not synthesize narrative claims. Never commit EPUB/XHTML bodies or protected passages.

## Acceptance

The implementation PR must include the adapter, focused unit tests, HoidScreen wiring tests, strict TypeScript coverage of HoidScreen, and a dedicated workflow. Keep it draft until final-HEAD CI passes. Do not merge automatically or retarget to main.
