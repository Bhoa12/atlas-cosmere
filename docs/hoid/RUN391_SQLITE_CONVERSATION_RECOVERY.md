# Run 391 — SQLite-backed safe conversation recovery

## Objective

Connect the Run 390 reader-intent checkpoint to the application's existing
process-wide Expo SQLite database and expose an explicit, progress-revalidated
restore choice in HoidScreen.

## Storage adapter

- `sqliteConversationRecoveryStore.ts` implements the provider-neutral
  `HoidConversationRecoveryStorePort`.
- `expoConversationRecoveryStore.ts` composes the adapter through
  `getExpoHoidDatabase()`; it does not open or close another connection.
- The adapter uses a dedicated singleton row in
  `hoid_conversation_recovery_v1`.
- Writes, compare-and-swap and generation-checked logical deletion run inside
  the shared database's exclusive transaction.
- Clear writes an empty-payload tombstone at the next generation instead of
  deleting the row. The adapter returns its generation with the empty payload;
  the core treats it as logically empty but carries that generation into the
  next CAS. A delayed pre-clear writer still carrying null is rejected, avoiding
  the ABA problem.
- SQLite busy/locked errors are reported as conflicts, never successful writes.
- Unsupported schema versions, malformed rows and corrupt payloads fail closed
  and are never replaced with an empty default.
- The payload is bounded to 8 KiB and remains the canonical metadata-only JSON
  created by the Run 390 recovery coordinator.

## Screen integration

The trusted host provisions the local recovery store and passes it to
HoidScreen. The screen waits until the reading-progress authority is ready
before attempting restore. It derives active work IDs from the current
progress snapshot and asks the coordinator to revalidate the checkpoint.

A pending restore is presented as an explicit reader choice. Accepting it
refreshes progress again, rebuilds the restore plan, checks that the progress
fingerprint did not change during the operation, and only then applies the
reader's focus, scope and topic interests. Dismissing it starts a fresh
conversation context.

The screen persists only the current reader intent: progress revision and
fingerprint, focus work ID, answer-scope work IDs/mode and selected taxonomy
IDs. It does not persist subject names, questions, answers, citations,
evidence IDs, chapter locators, EPUB cursors, summaries, signatures or provider
payloads. No restoration dispatches a model request, opens a book or unlocks
evidence.

The save queue serializes local writes. A settled restore is bound to the exact
progress scope used to create its plan; a changed scope suppresses saves until
the next restore decision has completed.

## Platform and privacy boundaries

- Native Expo SQLite is the only configured implementation.
- Web is unavailable because the shared Hoid database port requires native
  exclusive SQLite transactions.
- The database is device-local; this does not provide cloud or cross-device
  synchronization.
- The checkpoint digest detects corruption but is not a signature or
  authorization token.
- No EPUB/XHTML text is read, copied, uploaded or included in tests. Tests use
  synthetic payloads and catalogue-independent data.

## Validation

The dedicated workflow runs the SQLite adapter contract tests, the existing
recovery/continuity/recommendation regression suites, and TypeScript strict
mode for the adapter, Expo composition and Hoid screen integration.

Native Android/iOS device testing remains necessary to verify Expo's concrete
exclusive-transaction implementation under real app lifecycle conditions.
