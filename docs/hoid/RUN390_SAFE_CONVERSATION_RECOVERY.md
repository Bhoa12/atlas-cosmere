# Run 390 — Safe conversation recovery

## Purpose

Add a provider-neutral recovery boundary for Hoid without restoring narrative authority. The checkpoint stores reader intent only and is revalidated against the live progress and active catalogue before it can influence the UI.

## Persisted fields

The version-1 checkpoint is deliberately small:

- progress revision and SHA-256 progress fingerprint;
- optional reading-focus work ID;
- answer-scope mode and up to four work IDs;
- selected topic-taxonomy IDs;
- optional investigation domain/topic pair.

It does **not** contain prompts, answer text, chapter citations, evidence IDs, recommendation envelopes, EPUB cursors, locators, signed routes, provider payloads, entity labels or subject text.

The investigation field is only a topic hint. The reader must select the subject again before an investigation can be dispatched.

## Codec and integrity

`createHoidConversationRecoveryCheckpoint` validates a closed schema and canonicalizes IDs. `serializeHoidConversationRecoveryCheckpoint` emits only the versioned payload. `deserializeHoidConversationRecoveryCheckpoint` treats stored bytes as untrusted.

The SHA-256 digest detects accidental corruption and canonicalization drift. It is not a MAC, signature or proof of authenticity; all fields are still revalidated against the current catalogue and taxonomy.

## Restore rules

- Exact progress revision **and** fingerprint match: restore only still-active work selections and topic intent.
- Progress mismatch: drop reading focus, answer scope and investigation intent; retain only known topic interests.
- Inactive selected works: prune the affected scope. If a valid single/cross-work scope can no longer be formed, fall back to automatic scope.
- Any pruning clears the investigation hint.
- Every restore plan sets `requiresExplicitResume: true`; it cannot launch a model request, unlock evidence, open a reader or recreate a trusted envelope.

A restored plan is data, never a runtime-branded turn, recommendation, citation or authorization object.

## Storage port

`HoidConversationRecoveryStorePort` is provider-neutral and exposes read, atomic compare-and-swap and generation-checked clear operations. The adapter contract is local-only: checkpoint payloads must not be sent to model, search or recommendation providers.

No SQLite adapter or HoidScreen startup integration is added in this run. The next integration step must bind this port to the app-owned local database, call restore only after the progress store reaches its ready state, and require explicit reader confirmation before resuming.

## Privacy and source handling

The checkpoint is metadata-only. No EPUB/XHTML text is read, copied, uploaded or placed in tests. Tests use synthetic progress fingerprints and catalogue IDs already present in the repository.

## Validation

The dedicated workflow runs codec, restore-plan, coordinator and prior continuity regressions, followed by TypeScript strict mode.
