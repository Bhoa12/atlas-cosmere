# Hoid progress resolver

`resolveReadingProgress` is a pure, provider-neutral boundary between a reader's claimed position and a verified edition manifest.

## Contract
- A caller-supplied `verifyManifest(manifest)` must return exactly `true`; schema validity alone is not trust.
- Progress must be explicitly confirmed and match work, edition, and immutable manifest revision exactly.
- The unit ID and ordinal must identify the same manifest unit. Duplicate unit IDs/ordinals invalidate the manifest.
- Unknown, malformed, stale, unconfirmed, or unverifiable positions return an abstention reason. They never default to chapter 1 or a guessed location.

## Limitations
This resolver does not parse EPUBs, authenticate manifests, infer chapter order, or decide spoiler dependencies. The verifier must be backed by trusted ingestion/provenance checks. Its result authorizes a position only; evidence still requires separate spoiler authorization before generation.
