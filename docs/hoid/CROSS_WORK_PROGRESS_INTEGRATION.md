# Hoid cross-work progress integration

## Purpose

This integration suite exercises the existing provider-neutral answer orchestrator with a server-owned plan that spans two works. It protects the central spoiler invariant: completing one book does not grant access to evidence from another book.

## Trusted plan

The fixture declares two exact work/edition requirements:

- `mistborn-final-empire` / `edition-mistborn-en`: completed unit 8.
- `stormlight-1` / `edition-stormlight-en`: completed unit 4.

These identifiers and thresholds are synthetic acceptance data. They are not chapter mappings or claims about the private EPUBs.

## Required behavior

1. The server composition root derives reader identity from the active session.
2. The authorization port loads progress for every work in the server-owned plan.
3. Every required work must meet its own completed-unit frontier.
4. Evidence IDs are granted only after all work gates pass.
5. The provider receives only the granted opaque evidence IDs.
6. Every generated claim is checked by the orchestrator against the grant and then passed to the independent verifier.
7. Publication rechecks every participating work's progress revision. A change in either work denies release.

## Tests

- A reader below the secondary-work frontier is denied before provider generation.
- A reader satisfying both work frontiers may proceed through generation, verification, and publication.
- A revision change in the secondary work between authorization and publication blocks release.

## Boundaries and limitations

This suite validates the orchestration contract using deterministic in-memory server fixtures. It does not claim production authentication, actual EPUB chapter ingestion, exact chapter-unit mappings, a deployed evidence store, semantic entailment, or PostgreSQL transaction isolation. Those remain separate integration and release gates.

No copyrighted passages, full EPUB text, chapter summaries, or embeddings are stored in this test. The private bibliography remains metadata-only until the actual EPUB files are mounted and inspected by a trusted importer.
