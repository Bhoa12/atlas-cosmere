# Exact-unit reading focus — Run 453

## Purpose

The legacy reader focus is based on the cursor-v2 numeric chapter ledger. Run 453 adds a separate metadata projection for the v3 exact-unit ledger so Hoid can represent a chapter by both its visible chapter number and its edition-bound ordinal.

This matters when an edition contains repeated chapter labels. “Chapter 12” is not a unique location in such an edition; the ordinal distinguishes the exact occurrence without exposing an EPUB locator.

## Contract

`resolveHoidExactUnitReadingFocus({ progress, selectedBookId? })` accepts only a validated v3 progress snapshot.

- With one active work, it returns that work's focus.
- With multiple active works, it requires an explicit `selectedBookId`; it never chooses by array order.
- A selected work must already have an active v3 progress position.
- A cursor must resolve against the current edition manifest and the verified contiguous ordinal prefix.
- Completed work is represented only when the ledger contains the explicit `completed: true` attestation.
- An unsegmented collection or merged volume remains unavailable.

The focus includes the book identity, edition and manifest identity, visible chapter number, exact ordinal, ambiguity marker, and safe completed prefix. It excludes EPUB locators, navigation hashes, cursor objects, evidence IDs, claims, prose, and internal identity fingerprints.

## Duplicate chapter labels

For a repeated chapter number, the projection preserves both:

- `currentUnit.chapterNumber`: the visible chapter label;
- `currentUnit.ordinal`: the exact unit's position in the edition.

The current verified manifest for *Viento y Verdad* exposes an exact first occurrence of chapter 12 at ordinal 12. The projection can represent that unit as ambiguous-by-label while retaining its exact ordinal. A later occurrence is withheld if the verified manifest does not provide a complete contiguous prefix up to that ordinal. The system never jumps over a missing ordinal.

The same rule applies to any future edition: an exact locator or unit identity is not sufficient by itself; every preceding ordinal must also be verified.

## Validation and safety

`validateHoidExactUnitReadingFocus()` revalidates the v3 ledger, current work membership, edition manifest, progress revision and fingerprint before a focus is reused.

A focus is descriptive metadata only. Its `authorizationEffect` is always `none`. The trusted exact-unit answer host must independently re-authorize every claim, source, first-safe-appearance boundary, unlock and spoiler dependency. This module cannot grant access or change progress.

Malformed records, extra properties, accessors, invalid cursors, stale progress, unknown works and unverified chapter structures fail closed.

## Provider and copyright boundaries

The module has no provider SDK, network access, EPUB text extraction, chapter body, or summary dependency. It consumes only the existing v3 progress ledger and metadata-only edition manifest. No private EPUB content is copied or uploaded.

## Integration status

This is a provider-neutral domain module and its regression suite. The current Hoid screen still resolves its visible focus from the cursor-v2 application progress adapter; the v3 exact-unit focus is not yet wired into that screen. The trusted v3 host can use this contract when the application exposes a durable v3 reader-progress source.

The module is not a production knowledge activation and does not create narrative claims. Incomplete edition manifests remain unavailable rather than being inferred from bibliography metadata.
