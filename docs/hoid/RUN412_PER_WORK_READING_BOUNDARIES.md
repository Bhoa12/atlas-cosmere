# Run 412 — per-work reading boundaries for comparisons

## Purpose

Make the exact reading ceiling visible for each work in an explicit cross-work comparison. A comparison must never borrow a later chapter boundary from another selected work.

## Changes

- Add a provider-neutral snapshot that projects one independently validated cursor/completion boundary per selected work.
- Require two to four explicitly selected works for a cross-work snapshot; every work must be active and have a verified chapter manifest.
- Keep the currently open chapter separate from the completed-through chapter. Chapter N authorizes no assumption that N has been completed.
- Preserve explicit whole-work completion without inventing a final chapter number.
- Permit only the verified numeric prefix for partially segmented editions; ambiguous chapter numbers remain unavailable.
- Bind the display snapshot to the exact progress revision and fingerprint.
- Add a screen panel that displays each selected work's own boundary and fails closed if any boundary is unavailable.
- Repair the Run 411 CI regressions in the stacked branch: alphabetical output assertions now match the canonical title ordering; ambiguous chapters are tested through the cursor constructor rather than assuming an unavailable manifest unit; invalid progress fixtures no longer request a valid fingerprint; and the panel's label explicitly says EXPLORAR MANUALMENTE.

## Trust and provider boundaries

- The snapshot is descriptive metadata only and has authorizationEffect: none.
- It is not an evidence permission, spoiler authorization, provider payload or replacement for the trusted exact-unit answer host.
- No cursor, EPUB locator, manifest ID, source text, chapter prose or narrative summary is exposed.
- The provider selector remains unaware of progress fingerprints and exact chapter boundaries.
- Every claim still passes the independent exact-unit evidence and spoiler-dependency checks.

## Tests

- Single-work boundary and chapter-one behavior.
- Different current/completed boundaries for two works in the same comparison.
- No boundary borrowing between works.
- Explicit completion without a fabricated chapter number.
- Partial manifest safe-prefix behavior and ambiguous chapter rejection.
- Missing active work and unsegmented collection rejection.
- Invalid scope, invalid progress and accessor-backed scope rejection.
- Progress revision/fingerprint changes.
- Output data minimization and screen integration.

## Bibliography and source handling

The metadata-only bibliography remains the source catalogue. This change does not assert that a private EPUB is currently imported or accessible, and it does not copy or upload EPUB/XHTML bodies or protected passages.

## Isolation

- Branch: feat/hoid-ia-core-run412
- Parent: Run 411 HEAD 44355341b2cda9d516212aa1ccbe049c49410a63
- Pull request is a draft and is not merged.
- main and the Run 411 branch are not modified by this change.
