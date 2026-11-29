# Run 407 — bounded cumulative conversation context

## Purpose

Run 406 restored exact chapter anchors from the immediately preceding approved answer. This run extends that behavior to a bounded rolling window so a multi-turn explanation can retain relevant context from earlier approved turns without creating a second progress authority.

## Behavior

- Retain only the four most recent successfully presented turns in a session-local ring.
- Keep only contexts whose exact entity set matches the entity resolved for the current follow-up.
- Recheck each retained context against the current authoritative progress revision and fingerprint.
- Aggregate chapter anchors from source, first-safe-appearance and unlock references, deduplicated by edition-bound work/unit identity.
- Reject conflicting identities for the same work/unit and omit optional chapter narrowing if the aggregate exceeds 64 references or cannot be canonicalized.
- Select at most 12 unique prior claim IDs by scanning recent contexts newest first. The exact-unit runtime then canonicalizes identifier arrays deterministically before provider egress; recency affects membership, not the serialized ordering.
- When a follow-up narrows a cross-work context to one work, retain only chapter anchors from that work. Do not send prior claim IDs from a claim whose prior answer depended on works outside the narrowed scope.
- Clear the entire ring on progress invalidation, context reset, or session disposal. If the trusted host retracts a presented answer, purge the accumulated context for that exact entity set before another follow-up can reuse it.

## Spoiler and provider boundaries

- The ring contains only metadata from answers already presented through the trusted host.
- The durable unit-progress ledger remains the sole progress authority.
- Every candidate is independently reauthorized against source, first-safe-appearance, unlock and transitive spoiler prerequisites by the exact-unit runtime.
- Exact chapter references and progress stamps remain local to the trusted host; they are not sent to the provider selector.
- The selector receives only the bounded claim/entity/work identifiers already allowed by the existing conversation-context contract.
- Cumulative context is a retrieval hint, never an authorization grant.

## Tests

- Six-turn conversation retains only the four most recent approved contexts.
- Chapter anchors accumulate across turns and deduplicate by exact unit identity.
- Prior claim IDs are ordered newest first and bounded.
- Switching entities does not mix prior claim IDs or chapter anchors.
- Narrowing a cross-work follow-up to one work removes anchors from other works and omits cross-work prior claim IDs.
- Retracting a presented answer purges its entity's accumulated context and forces clarification on a pronoun-only follow-up.
- Existing progress-change invalidation, cancellation, stale-turn and chapter-scope tests remain in the suite.

## Authority and source boundary

- No progress is accepted from a model or request as an authorization grant.
- No production promotion or publication is enabled.
- No EPUB/XHTML body text is copied, embedded or uploaded; only existing chapter-reference metadata is reused.
