# Hoid IA: atomic publication boundary

## Purpose

Claim/evidence binding and spoiler authorization are necessary but do not close the race between the final freshness check and rendering. The host must own publication and serialize it with reading-state mutations.

This document specifies the host contract; it does not claim that a runtime implementation exists.

## Required host operation

Expose a single operation conceptually equivalent to:

`publishIfCurrent(candidate, expectedSnapshot, sink)`

The host MUST perform the following under one serialization boundary (transaction, actor mailbox, or equivalent linearizable mechanism):

1. Read the authoritative reading-state version and policy version.
2. Compare them with the versions captured when the candidate was authorized.
3. Confirm that the candidate's evidence decision and claim bindings refer to those exact versions.
4. Commit the candidate to the presentation model, or reject it without exposing any candidate text.

The reading-progress mutation path MUST participate in the same serialization boundary. A check followed by an unprotected UI write is not atomic and does not satisfy this contract.

## Candidate envelope

The host-created envelope should contain opaque identifiers and versions only:

- request/candidate ID;
- reading-state revision;
- per-work manifest revision(s);
- spoiler-policy revision;
- evidence-decision ID;
- approved claim IDs and their evidence IDs;
- expiry or cancellation generation, if used.

The model must not author or override these fields. The host creates the envelope after validating the decision.

## Outcomes

- `published`: candidate was committed while all expected revisions matched.
- `stale`: at least one revision changed; discard candidate and re-authorize from a fresh snapshot.
- `rejected`: malformed, incomplete, or internally inconsistent envelope; expose no candidate text.
- `cancelled`: request invalidated before commit; expose no candidate text.

A stale response must not be “repaired” by simply updating its revision numbers. It must be re-evaluated against fresh progress and evidence.

## UI and streaming rules

- Do not stream factual candidate tokens to the visible surface before publication authorization.
- If streaming is required, stream only into a private staging buffer; publish the accepted buffer atomically.
- On stale/rejected/cancelled outcomes, clear the staging buffer and any cached render artifact.
- Accessibility trees, notifications, previews, logs, and analytics must not leak staged text before commit.
- If the UI framework cannot atomically replace the visible model, use a generation token and ensure every render checks it before exposing content.

## Invariants and acceptance tests

1. Advancing progress between authorization and publication yields `stale`; no candidate bytes become visible.
2. Changing any relevant work-manifest revision yields `stale`.
3. Changing spoiler policy yields `stale`.
4. A candidate with an unknown evidence-decision ID is `rejected`.
5. A model-supplied revision cannot override the host envelope.
6. Concurrent progress mutation and publication have a single linearizable order: either publication precedes the mutation under the old authorized state, or mutation precedes publication and publication is rejected as stale.
7. A retry uses a new snapshot and reruns evidence authorization, claim verification, and spoiler filtering.
8. Staged text is absent from visible UI, accessibility output, notifications, and telemetry before commit.

Use synthetic fixtures only. Do not place private EPUB passages, copied prose, or plot-derived test strings in tests or logs.

## Scope boundary

This host operation proves freshness and atomic visibility only. It does not prove semantic truth, source availability, or that a claim is supported. Those remain separate checks. Provider adapters must not own or bypass publication authorization.
