# Hoid Run 439 — CI regression correction

## Root cause

The Run 438 verified chapter-document allowlist contains 24 inspected documents for
`twok` (El Camino de los Reyes). The implementation correctly reports 24, including
the newly verified chapter 24.

The historical regression suite still asserted an aggregate count of 23 in 20
independent cases. Those stale expectations caused the source-coverage, editorial
draft, offline-ingestion, source-ingestion and chapter/spoiler workflows to fail
while the individual digest checks remained valid.

## Change

- Update only the 20 aggregate `getVerifiedChapterDocumentCount("twok")` expectations
  from 23 to 24.
- Preserve every chapter digest, edition identifier, navigation fingerprint,
  source locator, spoiler boundary and pending-review state.
- Do not add source prose, EPUB/XHTML bytes or private filesystem paths.

## Validation

The failing Run 438 logs identify the same assertion mismatch:
`expected 24 to be 23` in
`src/hoid/verifiedChapterDocuments.test.ts`.

Run 439 CI is the acceptance gate. No test was removed, weakened or skipped.
No production knowledge, reading progress or spoiler authorization is changed.

## Isolation

- Base: `feat/hoid-ia-core-run438`
- Head: `feat/hoid-ia-core-run439`
- Draft PR; do not auto-merge.
- `main` is not a target.
