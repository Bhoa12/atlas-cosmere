# Conversation reading context display — Run 457

## Purpose

Run 456 exposes the trusted gateway's already-local exact-unit reading context to the React Native screen through a separate, redacted display projection.

The gateway already builds `HoidUnitProgressReadingContext` after a successful trusted turn. That object is local-only and contains progress revision/fingerprint, unit IDs and exact internal reading metadata. It must not be copied wholesale into React state or provider requests.

## Screen-port contract

`HoidTrustedConversationScreenPort.getReadingContextSnapshot(bookScope, turnId)` returns a display projection only when:

- the trusted conversation session has a current, successfully presented reading context;
- `turnId` exactly matches the turn that produced the latest trusted presentation; a stale caller from an earlier turn cannot read a later turn's context, even when both turns cite the same work;
- the requested book scope is canonical and contains one to four known works;
- every requested work is represented in the validated reading context;
- all positions and progress counts pass structural consistency checks.

The projection contains the selected works, title, reading status, visible chapter, exact ordinal, repeated-label ambiguity, completed prefix and manifest coverage. It deliberately omits progress revision/fingerprint, timestamps, unit IDs, identity fingerprints, manifest IDs, evidence IDs, local cursors, locators and source text.

The projection is ordered by the canonical answer scope, not by untrusted UI input order. Missing or stale context returns `null`; the screen never guesses a chapter.

The screen port also binds the getter to the exact canonical set of works cited by its most recently presented answer. A caller cannot request another tracked work merely by supplying a different valid scope. A new send attempt, malformed scope, sink invalidation, reset or disposal clears that display capability.

## UI behaviour

After a trusted answer has been presented and the screen has completed its final durable-progress comparison, `HoidScreen` requests the display projection for the works cited by that answer. It shows a local context panel with the chapter/ordinal and the completed prefix. A repeated chapter label is rendered as an index entry to avoid ambiguity.

The panel is cleared when a new turn starts, the conversation scope is reset, progress changes, the trusted context is reset, or the screen port is disposed. It is not created for non-trusted routes or for an answer whose provenance envelope was rejected.

## Security boundary

The display projection is descriptive metadata only and carries `authorizationEffect: "none"`. It does not unlock claims, recommendations, entities or cross-work routes. The exact-unit host remains the only authority for evidence, first-safe appearance, signed editorial trust and spoiler dependencies.

No reading context is included in provider requests. The provider continues to receive only its minimal authorized request and selected evidence context. UI display metadata is not serialized into conversation history or recovery checkpoints.

## Validation

Tests cover single-work and cross-work scope filtering, canonical ordering, missing positions, malformed counts, duplicate works, accessor-backed objects, extra fields, reset/disposal invalidation and redaction of private identifiers.

## Production status

This is a screen-port integration, not production activation. The existing app still passes `createBootstrap={null}` to `HoidTrustedScreenHost`, so trusted narrative generation remains disabled until native trust roots, reviewer registry, signed editorial package, anti-rollback checkpoint and provider transport are provisioned through the trusted bootstrap.


## Run 457 — turn-bound context capability

The screen port now requires the exact `turnId` returned by `send()` when requesting the reading-context projection. The port revokes the previous turn binding at the start of every send, on sink invalidation, reset and disposal. This closes a same-work interleaving case: a delayed UI continuation from turn A cannot read the context belonging to a later turn B merely because both answers cite the same book scope. The React Native screen carries the trusted `turnId` alongside the answer and supplies it to the projection call. The identifier is a capability check only; it is not included in the display projection or sent to the provider.

## Run 458 — CI contract reconciliation

The exact-unit display projection now uses the canonical coverage literal exported by
`HoidReadingManifest`: `verified-numeric-chapters`. The previous display type used
`verified-numbered-chapters`, while its runtime validator and the manifest already used
the numeric form. That mismatch made strict TypeScript fail in both the trusted screen
adapter and trusted application bootstrap workflows. The display test now asserts the
canonical literal so the contract cannot silently drift again.

The trusted screen answer fixture has also been migrated to reviewer trust registry v2:
it supplies the required reviewer independence domain and signs a schema-version-2
registry payload. The earlier fixture still declared schema version 1 even though the
canonical signing-message builder deliberately accepts only version 2. This was a
fixture migration defect, not a reason to weaken registry validation.

All signing keys and editorial statements in these tests remain synthetic test data.
No production trust root, private EPUB content, or narrative authorization is introduced.

The Run 456 display workflow is also configured to validate pull requests targeting
`feat/hoid-ia-core-run457`, and its whitespace comparison now uses that same base.
This makes the strict display/Ho​​idScreen type-check reachable from the Run 458 PR
instead of relying on the older Run 455 target filter.
