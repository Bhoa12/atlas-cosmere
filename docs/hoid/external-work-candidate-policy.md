# External-work candidate policy: The Fires of December

## Purpose

Record newly verified public bibliographic metadata without silently expanding the reader's private source catalogue.

## Verified metadata

The publisher's page identifies *The Fires of December* by Brandon Sanderson as a Cosmere novel in **Hoid's Travails**, with a hardcover on-sale date of 8 December 2026 and ISBN 9781250462657. The author's Cosmere standalones page also lists the work.

Sources:
- https://us.macmillan.com/books/9781250462657/thefiresofdecember/
- https://www.brandonsanderson.com/pages/standalones-cosmere

## Admission decision

Status is `external_candidate_not_user_authorized`. It is not part of the reader's declared private catalogue and must remain excluded from narrative retrieval, evidence stores, chapter summaries, embeddings, recommendation explanations that rely on plot content, and progress tracking.

The title and publisher metadata may be shown as a bibliographic notice only. Do not ingest publisher synopsis, sample chapters, reviews, Q&A, transcripts, or derivative narrative material.

## Future admission requirements

Admission requires an explicit user authorization and an actual accessible edition supplied to the trusted importer. The importer must establish edition identity and reading-unit structure before any chapter-scoped narrative use. Progress starts unset; it must never be inferred from another work or edition.

All derived assets inherit the candidate's exclusion until source admission and spoiler-scope adjudication succeed. Unknown scope fails closed.

## Invariants

1. Public availability is not user authorization.
2. Official Cosmere status is not proof that the user's edition is accessible.
3. No progress, chapter map, or evidence is fabricated.
4. No existing catalogue record is mutated by source-watch automation.
5. This record stores bibliographic metadata only, not protected narrative text.
