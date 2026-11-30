# Run 426 — local exact-unit context in trusted conversation

## Goal

Attach the validated Run 425 exact-unit reading projection to the approved,
in-memory conversation context so the application can render book/chapter-aware
state without passing the user's progress snapshot to the answer host or model
selector.

## Data flow

1. The session refreshes and validates the authoritative v3 progress snapshot.
2. It builds `HoidUnitProgressReadingContext` from that exact snapshot.
3. The host prepares and presents an answer using the existing request contract.
4. Only after presentation succeeds and a second progress read proves the same
   revision and fingerprint, the session stores the local reading projection
   alongside the approved conversation memory.
5. The local UI may read it through `getReadingContextSnapshot()`.
6. Progress invalidation, explicit context reset, host retraction, or disposal
   clears the projection together with the rest of the session memory.

## Spoiler boundary

- The projection preserves exact unit ID, ordinal, visible chapter number,
  ambiguity state, completed prefix, and next locked ordinal.
- The currently open unit is not counted as completed.
- The projection is not an evidence grant, selector input, answer prompt, or
  progress mutation.
- The request assembled for `HoidTrustedConversationHostPortV3.prepare()`
  remains an explicit allowlist. It does not contain `readingContext`,
  progress revision/fingerprint, completed-prefix fields, or reading titles.
- Exact source references retained for approved follow-ups remain local
  retrieval constraints; the exact-unit runtime independently rechecks source,
  first-safe-appearance, and unlock prerequisites against live progress.
- If the projection cannot be built or does not match the validated snapshot,
  the turn fails closed as `progress-unavailable`.

## Lifecycle

The reading projection is stored only after the answer is successfully
presented and the post-presentation progress read matches the pre-answer
snapshot. It is cleared on progress invalidation, explicit reset, retraction,
or disposal. No persistent copy is introduced by this run.

## Privacy

The projection contains catalog metadata and reading progress metadata only.
No EPUB bytes, XHTML, chapter prose, locators, navigation hashes, claims,
evidence IDs, or provider payloads are added to it. The source EPUBs are not
read, copied, or uploaded by this change.

## Validation

The dedicated workflow runs the trusted conversation gateway tests, exact-unit
reading context and cursor/ledger tests, spoiler dependency gate tests, exact
evidence runtime tests, strict TypeScript, and `git diff --check`.

Fixtures are synthetic. Passing tests demonstrate the code contracts and
regressions covered by those fixtures; they do not establish device-level
storage guarantees or factual coverage of every private EPUB.
