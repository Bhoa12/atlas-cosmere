# Hoid vertical safe-answer flow

This branch introduces one executable composition boundary, not another independent policy engine.

## Sequence

1. Authenticate at the trusted server boundary. Ignore caller-supplied reader identity.
2. Load an all-or-nothing context for the requested works. The context adapter is responsible for per-work chapter ceilings, edition/manifest identity and progress revision.
3. Retrieve evidence bound to that authorized context.
4. Send only the authorized context and evidence to the selected provider.
5. Validate the complete draft for claim support and direct/indirect spoilers.
6. Re-read the reader's progress revision. Abstain if it changed.
7. Publish using a host-side atomic compare-and-swap and a mandatory idempotency key.

The provider is replaceable because it only implements `generate({ question, context, evidence })`. It cannot authenticate readers, authorize works, validate claims or publish.

## Adapter contracts

All adapters are trusted server-side ports. Expected success values:

- `authenticate`: `{ status: 'authenticated', readerId }`
- `loadAuthorizedContext`: `{ status: 'authorized', revision, payload }`
- `retrieveEvidence`: `{ status: 'verified', items }`
- provider: `{ text }`
- `validateDraft`: `{ status: 'approved' }`
- `readProgressRevision`: `{ status: 'verified', revision }`
- `publishAtomically`: `{ status: 'published', answerId }`

The publication adapter must atomically compare the current revision with `expectedRevision`, persist the answer once for `idempotencyKey`, and return an unambiguous receipt. A timeout or unknown result is an abstention; the draft is never returned to the caller.

## Privacy and spoiler guarantees

This module does not log prompts, evidence, drafts or provider errors. It returns only stable abstention codes on failure. Tests use synthetic IDs and no narrative content. Private EPUB bytes, excerpts, chapter summaries and inferred plot relationships must not be committed.

This is an orchestration boundary, not proof that the adapters are production-grade. Real authentication, source-manifest verification, per-work authorization, factual entailment, semantic spoiler detection, persistent revisioning and transactional publication remain external implementation requirements. Missing or uncertain adapter results fail closed.
