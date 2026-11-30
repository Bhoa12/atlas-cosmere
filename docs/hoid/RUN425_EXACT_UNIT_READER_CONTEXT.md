# Run 425 — exact-unit reader context projection

## Goal

Expose a provider-neutral, metadata-only projection of the authoritative v3
exact-unit progress ledger for chapter-aware UI and conversation context.

The earlier cursor reading context is a v2 numbered-chapter projection. The
v3 ledger can preserve exact unit identity when a visible chapter label is
duplicated. This projection keeps that distinction visible rather than
collapsing it to a chapter number.

## Contract

- `buildHoidUnitProgressReadingContext()` validates the complete v3 snapshot
  before projecting any position.
- In-progress positions retain book ID/title, exact unit ID, ordinal, visible
  chapter number, and whether that label is ambiguous.
- `completedThroughOrdinal` describes only the contiguous prefix before the
  currently open unit.
- `nextLockedUnitOrdinal` is the current unit: opening a chapter is not
  completion and does not unlock that chapter's narrative evidence.
- `completedThroughChapter` is provided only through the cursor validator's
  safe legacy projection. It is null when that projection cannot be proven.
- Whole-work completion is reported only when the durable snapshot contains
  the explicit `completed: true` attestation.
- Explicit reading order is retained; missing order values use a deterministic
  book-ID fallback.

## Scope and privacy

- This is a local metadata projection, not an answer, summary, evidence grant,
  recommendation approval, or progress mutation.
- No EPUB bytes, XHTML, chapter titles, prose, locators, navigation hashes,
  claims, or evidence IDs are returned.
- The current manifest catalogue covers verified numbered chapters only.
  Prologues, epilogues, interludes, collection sections, and unsegmented merged
  volumes are not inferred by this projection.
- Duplicate visible chapter labels remain distinct through exact unit ID and
  ordinal; the numeric compatibility watermark is withheld if unsafe.

## Validation

The dedicated workflow runs the new projection tests plus regressions for the
v3 progress ledger, exact-unit cursor, spoiler dependency gate, and trusted
conversation gateway, followed by strict TypeScript and `git diff --check`.

No private Cosmere text or EPUB payload is used.
