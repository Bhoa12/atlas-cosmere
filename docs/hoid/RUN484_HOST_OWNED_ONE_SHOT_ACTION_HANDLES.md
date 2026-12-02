# Run 484 — host-owned, one-shot recommendation action handles

## Purpose

Add a small in-memory authorization registry for the future HoidScreen action boundary. The UI receives only an opaque handle; it does not supply a subject, progress, edition, chapter, or locator when requesting an action.

## Contract

- The host creates the registry per trusted session and provides a cryptographically secure handle factory. The factory must return unpredictable, unique values; this module deliberately does not choose a platform RNG.
- The host issues a handle only after the recommendation and its target have already been authorized and the target locator has been verified against the selected edition's navigation manifest.
- Each entry binds the action to subject fingerprint, progress revision, scope fingerprint, editorial revision, and navigation-manifest revision.
- At action time, the host obtains a fresh snapshot from authoritative reader/editorial state and calls `resolveAndConsume`.
- A known handle is consumed before freshness checks. Stale, malformed, throwing, unknown, and replayed requests fail closed.
- The returned action is an internal capability, not a navigation command by itself. The host must route it through the reader's verified navigation API; it must not trust UI-supplied locators.

## Limits

This is session-local in-memory state, not a cross-process token, signed credential, or substitute for server authorization. A host must not persist handles or accept them from another session. Revision values must be authoritative and change whenever the corresponding source changes. The registry does not itself verify a locator against an EPUB; issuance must occur downstream of the trusted manifest validator.

## Tests

Synthetic tests cover matching one-shot resolution, replay rejection, changes to each bound revision/identity, weak or duplicate handles, invalid snapshots, and failure of the live-state provider.

No private EPUB passages, extracted XHTML, or copyrighted text are included. The supplied bibliography remains a catalogue only; this change adds no Cosmere claims or summaries.
