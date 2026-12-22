# Atomic answer publication runtime fence

This provider-neutral boundary receives a fully generated candidate answer and
a server-derived scope/revision snapshot. It does not authenticate readers,
authorize evidence, or verify semantic claims; those remain upstream duties.

## Required transaction contract

The injected compareAndPublish port MUST, in one durable transaction:

1. Re-authenticate the server-side reader/work/edition scope.
2. Compare progress, catalogue, source-policy, and evidence-index revisions.
3. Confirm that the evidence grant remains active and belongs to the exact
   reader, work, and edition used for generation.
4. Persist the complete answer only if every comparison succeeds.
5. Commit before returning { committed: true }; rollback and deny on mismatch.

The module returns metadata only. The caller must not disclose or stream the
candidate answer before published=true. A stale or failed publication requires
discarding the candidate and restarting authorization and generation.

## Security boundary

- RLS is defense in depth, not authentication.
- Revisions must come from trusted server composition, never client progress.
- This is not a distributed lock and cannot make a weak publisher atomic.
- The adapter does not select PostgreSQL or any model provider.
- Tests use synthetic identifiers and synthetic answer text only.
- No EPUB bytes, excerpts, summaries, or embeddings are stored here.

## Test

node --test packages/hoid-core/atomic-answer-publication.test.mjs
