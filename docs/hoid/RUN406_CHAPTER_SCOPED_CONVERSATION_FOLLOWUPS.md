# Run 406 — chapter-scoped conversation follow-ups

## Purpose

The exact-unit runtime already accepts an edition-bound `chapterScope` as a local retrieval constraint. The V3 conversation session retained exact source, first-safe-appearance and unlock references after each approved answer, but follow-ups restored only entity and work identifiers. This left useful chapter context unused.

Run 406 reconnects those existing contracts without creating a second progress authority or widening the reader's spoiler permissions.

## Behavior

- On a follow-up that reuses the previous approved answer, derive exact chapter anchors from its retained citation references.
- Include source, first-safe-appearance and unlock anchors. They are deduplicated by work and exact unit identity.
- Filter anchors to the resolved book scope, so a follow-up that narrows to one work cannot inherit chapter references from other works.
- Canonicalize the resulting list with the existing edition-bound chapter-scope validator.
- Attach the canonical scope only when every work in the resolved scope is represented and the list fits the existing 64-reference bound.
- If a safe scope cannot be formed (for example, because an anchor is ambiguous or stale), omit this optional retrieval narrowing. This does not grant access: the runtime still checks every signed source, first-safe-appearance and unlock prerequisite against the live progress ledger.
- A progress change continues to invalidate the conversation context and retract active answers.

## Provider boundary

The chapter scope is passed only to the trusted local answer host. The exact-unit runtime uses it to constrain retrieval and does not include it in the provider selector request. Existing runtime tests assert that `chapterScope`, unit IDs and identity fingerprints are absent from provider egress.

## Tests

- Cross-work follow-up restores exact chapter anchors for every represented work.
- Narrowing a follow-up to one work removes anchors from other works.
- Changing entity explicitly does not inherit the previous chapter scope.
- Existing tests continue to cover progress invalidation, stale turns, selector egress isolation, independent spoiler prerequisites, and chapter-scope validation.

## Authority and source boundary

- No progress is accepted from a model or caller as an authorization grant.
- The durable unit-progress ledger remains authoritative.
- The exact-unit runtime independently revalidates source, first-safe-appearance and unlock references.
- No production promotion or publication is enabled.
- No EPUB/XHTML body text is copied, embedded or uploaded; only existing chapter-reference metadata is reused.
