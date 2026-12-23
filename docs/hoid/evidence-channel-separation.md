# Evidence channel separation

Hoid must not confuse author commentary, interviews, convention Q&A, publisher copy, marketing samples, or fan references with evidence from a reader's admitted book edition. External material may contain information beyond the reader's declared progress.

## Channels

- **Chapter evidence**: admitted `book_text` bound to the exact work, edition, manifest revision, and reader frontier.
- **External context**: author Q&A/interviews and publisher metadata. Never eligible for chapter-grounded answers; usable only in a separately requested, explicitly labelled external discussion.
- **Quarantined external context**: unknown or cross-work spoiler scope. Excluded from ordinary retrieval; derivatives inherit quarantine.

## Invariants

1. External source kinds never become chapter evidence, even if authoritative or associated with a named book.
2. Book evidence must be admitted, non-quarantined, and match the exact work, edition, and manifest revision.
3. Its chapter index must be at or before the reader's authorized frontier.
4. Unknown source kinds and malformed/accessor-backed records fail closed.
5. This deterministic gate is not semantic spoiler detection, authentication, or transactional publication. Revalidate trusted progress and policy revisions at release time.

Run: `node --test src/hoid/evidence-channel-policy.test.mjs`

No copyrighted passage, transcript, Q&A answer, private EPUB content, summary, or embedding belongs in this module.