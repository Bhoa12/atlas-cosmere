# Authenticated, atomic answer pipeline

This module is a provider-neutral orchestration boundary, not a complete Hoid runtime.

## Fixed sequence

1. Authenticate the request through a trusted host adapter.
2. Use only the returned server-authenticated reader ID for progress and evidence operations.
3. Read verified per-work progress.
4. Retrieve evidence; abstain if none is available.
5. Validate claim/evidence links and factual support.
6. Run spoiler authorization.
7. Generate a draft only after every gate passes.
8. Re-read progress and require the exact same revision.
9. Publish through a host transaction using compare-and-swap on that revision and an idempotency key.

The caller-provided `readerId` is deliberately ignored. The authenticated identity is passed explicitly to every reader-scoped adapter.

## Publication contract

`publishAtomically` must commit the answer and verify the expected progress revision in one transaction (or equivalent conditional write). It must be idempotent for the supplied key. If the result is ambiguous, this module returns only an abstention reason and never returns the draft.

## Trust boundaries and limitations

Adapters are trusted server-side ports. This module does not implement authentication, database transactions, EPUB parsing, cryptographic manifest verification, factual entailment, or semantic spoiler detection. Those must be supplied by independently tested implementations. Unknown, stale, unavailable, or rejected results fail closed.

Tests use synthetic identifiers and content only. Private EPUB bytes, excerpts, chapter summaries, and inferred plot relationships must never be committed here.
