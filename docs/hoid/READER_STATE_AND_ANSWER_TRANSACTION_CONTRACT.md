# Hoid Reader State Contract

Status: proposed contract; not an implementation claim.

## Purpose

Define the smallest trusted, provider-independent snapshot that every Hoid
answer must consume. The reader's progress is authoritative server state;
provider output, conversation text, and retrieval results cannot advance it.

## Canonical state

A reader-state snapshot contains:

- `readerId`: authenticated principal identifier (never accepted from model output).
- `revision`: monotonically increasing server revision.
- `catalogueWorkId`: stable work identifier.
- `editionId`: edition/translation identifier whose chapter map is in use.
- `position`: a canonical chapter/section cursor from that edition's reading map.
- `completedThrough`: highest contiguous completed cursor, not the furthest
  chapter the reader has opened.
- `updatedAt`: server timestamp.
- `source`: explicit user confirmation or trusted progress-import record.

The catalogue must distinguish work, edition, and reading order. Chapter numbers
are not globally comparable across editions, translations, novellas, or
collections. A missing or ambiguous chapter mapping is an unknown position,
not permission to guess.

## Trust and update rules

1. Authenticate the reader before loading or mutating state.
2. Read state from the server-side progress store; never trust a client-supplied
   reader ID or model-generated progress.
3. Require an expected revision for writes (compare-and-swap). Reject stale
   updates rather than silently overwriting newer progress.
4. Advance `completedThrough` only on explicit confirmation. Opening a chapter
   does not mark it completed.
5. A change of edition requires an explicit mapping review. If no verified
   mapping exists, preserve the old position as edition-scoped and mark the new
   position unknown.
6. On missing, corrupt, stale, or contradictory state, fail closed: do not
   retrieve or disclose material beyond the most conservative verified bound.

## Answer transaction

Each answer request captures an immutable progress snapshot and its revision.
Retrieval, evidence authorization, generation, and validation are bound to
that exact snapshot. Immediately before publication, reload the current
revision. If it differs, discard the generated answer and restart or abstain.
Never publish an answer authorized against a stale progress revision.

## Spoiler authorization invariant

An evidence item is usable only when all of the following hold:

- its work and edition are in the authorized catalogue;
- its location is mapped to the same edition's canonical reading order;
- its end location is at or before the reader's verified `completedThrough`;
- all cross-work prerequisites are independently satisfied;
- its provenance and authorization decision are server-issued.

Unknown location, unknown prerequisite, or unavailable source means deny.
A model cannot override a deny decision or create an authorization receipt.

## Provider boundary

Provider adapters receive only the minimum prompt context already authorized
for the captured snapshot. They return untrusted structured output. They do
not receive credentials, mutate reader state, select the reader's progress,
authorize evidence, or publish answers.

## Required test matrix

- unauthenticated request is rejected;
- client/model attempts to set another reader's ID are ignored/rejected;
- stale revision update is rejected;
- chapter opened but not completed does not advance the safe bound;
- edition switch without verified mapping yields unknown position;
- missing/corrupt progress fails closed;
- evidence after completedThrough is denied;
- evidence from a different edition is denied absent an explicit mapping;
- unmet/unknown cross-work prerequisite is denied;
- progress revision changes during generation, so publication is discarded;
- provider output cannot change the captured snapshot or authorization;
- explicit progress confirmation advances only the intended work/edition.

## Privacy and source handling

Persist metadata and reading structure needed for progress. Do not copy or
upload full copyrighted EPUB text. Summaries and evidence records must be
original, provenance-linked, and limited to material actually accessible and
verified. If a private source or passage is unavailable, mark it unavailable;
never fabricate a citation or claim it was consulted.

## Acceptance criteria

This contract is complete only when an end-to-end vertical slice proves the
invariants with a real persistence adapter, deterministic fake provider,
spoiler-policy fixture, and publication-revision race test. Documentation alone
does not satisfy implementation acceptance.
