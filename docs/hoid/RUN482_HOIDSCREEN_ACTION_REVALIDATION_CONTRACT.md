# Run 482 — HoidScreen action revalidation contract

## Status

Design contract only. This document does not claim that HoidScreen navigation is implemented or enabled.

## Threat model

A recommendation view may be stale, forged, replayed, or detached from the reader state that authorized it. A UI callback is not an authorization boundary. A previously valid recommendation must not grant continuing permission to navigate or disclose evidence.

## Required action flow

1. The UI submits only an opaque recommendation key and an action intent. It must not submit a chapter ordinal, EPUB href, evidence ID, claim text, or progress value as authority.
2. The application host resolves the key against its current trusted recommendation result.
3. The host obtains the current reader progress and edition/scope from the authoritative reader state, not from UI state or a provider response.
4. The authorization service re-evaluates the recommendation and destination against that current state.
5. The navigation adapter resolves a verified locator from the edition's trusted navigation manifest.
6. Only after all checks pass may the host navigate. Any missing, stale, mismatched, or ambiguous input fails closed.

## Invalidation rules

Invalidate the view and reject pending actions when any of these changes:
- completed-chapter cursor or progress revision;
- selected work, edition, or reading scope;
- editorial registry revision;
- recommendation-service result identity;
- verified navigation-manifest revision.

An open chapter is not a completed chapter. For sequential reading, the completion boundary must be explicit and tested; do not infer completion from the currently displayed location.

## Provider isolation

Provider output may suggest opaque candidate IDs, but cannot supply approved prose, locators, chapter numbers, evidence, completion state, or an authorization decision. Provider failure or malformed output must not relax local checks.

## Privacy and copyright

The screen projection should contain only the minimum approved original summary and user-facing metadata. Do not expose EPUB text, raw hrefs, internal evidence identifiers, source digests, or private file paths to UI logs, analytics, or providers. Source passages unavailable in the runtime must be treated as unavailable, not reconstructed.

## Required acceptance tests before enabling navigation

- stale view rejected after progress advances;
- action rejected when work/edition/scope changes;
- forged key and replayed key rejected;
- UI-supplied chapter/locator ignored or rejected;
- currently open chapter not treated as completed;
- unknown or duplicate navigation locator fails closed;
- manifest revision change invalidates prior action;
- provider proposes a spoiler-bearing or out-of-scope candidate and local authorization rejects it;
- no locator or evidence identifier appears in screen DTO or telemetry;
- navigation is never executed on failed authorization.

## Enablement gate

Navigation remains disabled until the host can demonstrate authoritative progress, verified edition manifests, action-time revalidation, and passing adversarial tests. Empty or incomplete editorial registries must continue to produce an unavailable/abstain result.

## Bibliography handling

The user-provided catalogue of Cosmere and Roshar EPUBs is a source inventory, not evidence that any passage has been accessed. Editorial summaries must be original, reviewed, and linked to verified chapter-level provenance. Do not commit full text or copied passages.
