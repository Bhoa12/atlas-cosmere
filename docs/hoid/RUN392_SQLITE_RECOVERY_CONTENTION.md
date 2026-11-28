# Run 392 — retryable SQLite recovery contention

## Problem found in Run 391

The dedicated Run 391 workflow failed in the SQLite adapter suite. The contention fixture armed its next-transaction failure before calling `compareAndSwap`. Because the adapter lazily initializes its table first, the injected `SQLITE_BUSY` occurred during the DDL transaction rather than during the compare-and-swap write.

The adapter mapped every initialization failure to `unavailable`, even when the underlying error was a transient SQLite busy/locked condition. This contradicted the store contract's retryable-conflict semantics and made a temporary lock indistinguishable from a permanent storage failure.

## Changes

- Map `SQLITE_BUSY` and `SQLITE_LOCKED` during lazy initialization to `conflict` in both `compareAndSwap` and `clear`.
- Continue mapping non-contention initialization failures to `unavailable`.
- Split the contention regression into distinct cases:
  - busy during the actual compare-and-swap transaction;
  - busy during lazy table initialization;
  - busy during generation-checked logical clear.
- Verify that each conflict leaves the checkpoint unchanged and that a subsequent retry can succeed.
- Preserve tombstone generations, CAS semantics, payload bounds and fail-closed handling of corrupt rows.

## Safety and privacy

- A conflict is never reported as a successful write.
- No automatic unbounded retry is introduced; the coordinator can make a bounded caller-controlled retry.
- Non-SQLite errors remain unavailable and do not get silently retried.
- No progress, spoiler permission, narrative evidence or provider payload is stored or changed by this patch.
- Tests use synthetic SQLite rows and payloads only. No EPUB/XHTML text, private locator or protected source material is read or added.

## Validation

The dedicated workflow runs the SQLite recovery adapter tests, checkpoint and continuity regressions, recommendation-binding regressions, and strict TypeScript for the adapter, Expo composition and Hoid screen integration.

Run 391's failing execution: https://github.com/Bhoa12/atlas-cosmere/actions/runs/46175583604

Run 392 is not considered validated until its workflow succeeds on the final branch HEAD. Native Android/iOS transaction behavior still requires device-level testing.

## Isolation

- Branch: `feat/hoid-ia-core-run392`
- Base: `feat/hoid-ia-core-run391`
- PR remains draft; no auto-merge.
- No changes to `main` or earlier run branches.
