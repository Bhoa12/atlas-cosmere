# Run 428 — trusted adaptive recommendation screen port

## Purpose

Put the Run 427 adaptive recommendation composer behind a host-owned screen boundary. The UI receives only a branded, display-safe projection; it cannot provide progress, route catalogues, signatures, evidence, locators, or provider output.

## Composition

- readProgress is a host-owned read of the authoritative exact-unit v3 ledger.
- An optional HoidTrustedCuratedPathRecommendationScreenPort is accepted only when its in-process brand is valid. That port independently reloads the pinned trust configuration, anti-rollback registry revision, signed catalogue, evidence packages, and current progress.
- Optional reader preferences are loaded locally and only reorder or limit already-authorized routes.
- The Run 427 composer creates exact-unit resume items and, when available, signed cross-work recommendations. It never advances progress or creates a navigation locator.

## Freshness and race handling

1. Read and validate progress.
2. Ask the trusted curated-path port for a fresh projection, if configured.
3. Read local preferences.
4. Read and validate progress again.
5. Reject the entire display projection if the second revision or fingerprint differs.
6. The composer independently checks that a curated-path projection is bound to the exact progress fingerprint.

Concurrent presentations are generation-fenced. A newer presentation invalidates the older result. Abort and disposal are fail-closed.

## Failure behavior

- Invalid or unavailable progress withholds all recommendations.
- An unavailable curated route does not erase a safe exact-unit resume suggestion; it marks cross-work recommendations as withheld.
- Invalid preferences withhold cross-work ranking but do not invalidate exact-unit resume suggestions.
- If the curated route port is not configured, the display explicitly reports not-configured; no cross-work order is inferred.
- Empty progress with no verified route produces an explicit empty result.

## Privacy and provider independence

The screen projection contains only safe display fields: work IDs/titles, exact unit ordinals and visible chapter numbers, signed route rationale, and manual-selection actions. Progress fingerprints, signatures, evidence IDs, source locators, EPUB content, and provider payloads remain outside the projection. No LLM SDK, network call, or provider is imported.

The private EPUBs are not read, copied, or uploaded by this run. The bibliography remains a metadata catalogue; no factual cross-work route is added.

## Tests

Synthetic tests cover exact-unit resume, empty progress, withheld routes, invalid progress, progress races, cancellation, generation fencing, configuration accessors, route-port branding, projection branding, privacy, and ownership boundaries. They do not establish device-level storage guarantees or factual coverage of private EPUB passages.

## Integration status

This is a trusted host/screen composition port. It is not yet wired into HoidScreen.tsx; the current screen uses the existing cursor-backed recommendation path. The new port targets the v3 exact-unit ledger and can be integrated once the application composition uses that authoritative progress source.
