# Run 478 — HoidScreen recommendation presentation boundary

## Purpose

Define a provider-neutral, spoiler-safe presentation contract between the Hoid application service and HoidScreen. This document is an interface decision, not a claim that the UI integration is complete.

## Authority model

- The application service is the only source of recommendation executions.
- The presentation adapter may format and navigate; it must not authorize evidence, infer completion, or generate/alter editorial claims.
- Provider output is untrusted input and must never be accepted as a presentation execution.
- A UI card is displayable only when the service returns a trusted, evidence-authorized execution for the current reader-context revision.

## Proposed view model

The UI-facing projection should contain only:
- stable recommendation identifier;
- original reviewed heading and rationale segments;
- source-work identifier and verified chapter locator(s);
- reader-context revision used for authorization;
- explicit availability state (ready / unavailable);
- an opaque continuation action identifier.

Do not expose provider prompts, hidden registry internals, raw EPUB text, or mutable runtime objects.

## Staleness and spoiler rules

1. Bind each projection to the exact progress revision and selected work scope.
2. On any progress, edition, scope, or registry revision change, invalidate cached cards and request a fresh service execution.
3. Opening chapter N is not completion of N; the completed watermark is at most N-1.
4. A multi-work recommendation is visible only if every cited work independently passes its own progress filter.
5. Missing, ambiguous, stale, or inaccessible evidence yields unavailable/abstain; never fill gaps from model memory.
6. Navigation must use a verified local locator, not a chapter number inferred by the provider.

## Interaction contract

- “Explore” submits the opaque action identifier back to the application service; it does not directly fetch or render source content.
- “Why this?” displays only the reviewed rationale segments returned by the trusted service.
- “Open chapter” is offered only when a verified locator exists and is still within the current completed boundary.
- UI state is not persisted as evidence of reading progress. Progress changes must come from the reader's authoritative progress store.

## Required tests before implementation

- forged provider response cannot produce a card;
- stale context revision invalidates a card;
- current chapter is never treated as completed;
- one blocked work suppresses a cross-work recommendation;
- missing locator removes navigation affordance;
- rendering and navigation never expose EPUB body text;
- unavailable service produces an explicit empty/abstaining state;
- changing scope refreshes the projection.

## Source-data policy

Use the supplied Cosmere and Roshar bibliography as a catalog of work identifiers and metadata. Do not copy or upload full EPUB/XHTML text. Editorial claims must be original, reviewed, and linked to verified local evidence. If source bytes or a passage are unavailable, record that limitation and do not assert it was consulted.

## Implementation status

Run 478 records the contract only. HoidScreen wiring, view-model implementation, and the tests above remain future work; no production recommendation is enabled by this document.
