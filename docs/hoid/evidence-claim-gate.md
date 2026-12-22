# Evidence-to-claim gate

## Purpose
A deterministic, provider-neutral policy boundary between retrieval and answer
publication. It checks proposed claim evidence against source admission and
the reader's current book/chapter progress. It does not generate prose, fetch
source text, or publish answers.

## Contract
Inputs are proposed claims, an authenticated reader progress snapshot, a
catalog snapshot, and a source-policy snapshot. Evidence locators contain only
source ID, book ID, and zero-based chapter index. Protected passages and
quotations must remain inside the private content adapter.

## Fail-closed rules
- Accept only confirmed, interpretation, theory, or unknown classifications.
- Non-unknown claims require at least one valid evidence locator.
- Every source must exist and have status admitted; missing, quarantined,
  excluded, or unrecognized sources are rejected.
- Evidence must reference a catalogued book and a chapter not beyond the
  reader's maximum readable chapter index for that book.
- A source bound to a book cannot support evidence for another book.
- Invalid input and invalid revisions are rejected.
- Decisions return indexes, codes, and policy revisions only, never claim text,
  excerpts, or source content.

## Publication boundary
This is a pre-publication policy check, not a replacement for the final
transactional publication fence. The caller must compare returned revisions
with authoritative revisions inside the publication transaction and discard
the entire candidate answer on any mismatch. Reader progress and source status
must be derived server-side, never accepted from client input.

Chapter indexes are structural identifiers, not proof that a private EPUB has
been imported. The private EPUB catalog remains metadata-only until the files
are available and their navigation documents are verified.

## Test
Run: `node --test packages/hoid-core/evidence-claim-gate.test.mjs`
