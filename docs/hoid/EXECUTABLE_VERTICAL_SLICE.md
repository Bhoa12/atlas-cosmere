# Hoid executable vertical slice

This test composes the existing provider-neutral answer orchestrator with deterministic
server-side ports. It is an executable contract test, not a production deployment.

## Covered path

- Derive the reader subject from a server session.
- Resolve an exact work and edition.
- Load reader-specific progress.
- Enforce a minimum reading frontier before retrieval.
- Resolve opaque evidence handles for that reader.
- Revalidate progress before generation.
- Generate through the provider port.
- Verify every claim independently.
- Compare the publication revision and publish only after verification.

## Adversarial cases

1. A reader below the required frontier is denied before provider invocation.
2. Reader B cannot borrow Reader A's progress or evidence.
3. A changed publication revision prevents answer release.

Run with Node.js 22:

`node --test packages/hoid-core/answer-disclosure-orchestrator.test.mjs packages/hoid-core/vertical-slice-composition.integration.test.mjs`

## Explicit limits

The tests use deterministic in-memory ports. They do not prove production authentication,
catalogue admission, EPUB ingestion, source quarantine, PostgreSQL transaction isolation,
or a deployed provider integration. Those remain separate release gates. No EPUB text,
passages, summaries, or embeddings are included.
