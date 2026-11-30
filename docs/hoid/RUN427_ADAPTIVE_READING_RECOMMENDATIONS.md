# Run 427 — adaptive reading recommendations

## Purpose

Compose a single, provider-neutral recommendation result from the authoritative exact-unit progress ledger and the already established signed curated-path pipeline.

This run deliberately does not author a Cosmere-wide reading order. The production curated-path catalogue remains explicitly empty until real routes have bounded evidence, two trusted approvals and a current trust registry.

## Inputs and trust boundaries

- The v3 progress snapshot is validated by the exact-unit recommendation planner.
- Resume candidates are generated only for units already open in the reader. The currently open unit is not marked complete and the planner never increments its ordinal.
- A cross-work projection must be the in-process capability produced by `projectHoidCuratedPathRecommendationsForDisplay`.
- The projection is additionally bound to the exact progress fingerprint used during its validation. A projection from an older revision is withheld, even if its display strings remain plausible.
- Reader preferences can reorder and truncate only the already approved projection. They cannot add a work or change its rationale.
- A new work always uses `manual-reader-selection-required`; this composer does not create a chapter locator or navigation handoff.

## Output

The result contains:
- exact-unit resume items with work ID, ordinal and safe chapter label;
- optional next-work items copied from a signed editorial path projection;
- a reasoned state when no safe next-work recommendation is available;
- progress and result fingerprints for deterministic local caching.

No EPUB prose, private locator, navigation digest, provider response, claim text or raw editorial evidence is returned.

## Spoiler policy

The composer is not an evidence authorizer. It cannot grant access to claims, chapters or source passages. The curated-path projector must revalidate the signed catalogue, reviewer quorum, evidence packages and current progress before a display capability is issued. The composer rejects that capability if its progress fingerprint no longer matches.

If there is no approved route, Hoid returns no cross-work recommendation rather than guessing a reading order from publication order, bibliography order or fandom convention.

## Provider independence

The module imports only Hoid domain contracts and deterministic local functions. It makes no network request and does not depend on an LLM SDK.

## Tests

Synthetic fixtures cover exact-unit resume, empty progress, signed route projection, local preference ranking, stale projection rejection, forged projection rejection, invalid preferences, invalid progress and invalid limits. Fixtures contain no Cosmere plot facts and no EPUB text.

## Integration status

This is a provider-free domain composer. It is not yet wired into the production conversation screen or backed by a non-empty production route catalogue. That integration requires a trusted catalogue payload and an explicit UI handoff.
