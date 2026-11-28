# Hoid IA Run 388 — progress-bound conversation continuity snapshot

## Objective

Compose the latest visible narrative turn and all currently eligible recommendation surfaces into one ephemeral, progress-bound screen snapshot. This closes the gap between the Run 387 turn envelope and the independent Run 386 recommendation envelopes without making recommendations part of a narrative answer's citation scope.

## Contract

`src/hoid/conversationContinuitySnapshot.ts` defines `HoidConversationContinuitySnapshot`:

- one exact progress revision and SHA-256 fingerprint;
- an optional locally branded `HoidConversationTurnEnvelope`;
- up to three locally branded recommendation envelopes, at most one per recommendation kind;
- a runtime WeakSet brand that is not preserved by JSON serialization.

A snapshot may contain only a turn, only recommendations, or both. Empty snapshots, stale components, duplicate recommendation kinds, unknown properties, accessor-backed records, sparse arrays and JSON-restored objects are rejected.

## Recommendation envelope integrity

Run 388 adds a private runtime brand to all recommendation-envelope factories, including fixed-copy abstentions. The brand is issued only after the existing trusted display projector or curated-path host projection has passed its current checks. The continuity snapshot accepts only objects carrying that brand.

## Screen integration

`HoidScreen` composes:

1. the latest visible turn (messages are already filtered by the current progress scope);
2. the resume-reading envelope only after its existing live-progress and edition-freshness checks;
3. the topic-interest envelope only after its explicit topic-selection and trusted-presenter bindings match;
4. the curated-path envelope only when its progress scope matches the live scope.

The composed snapshot becomes the render gate for all three recommendation surfaces. A failed composition hides the recommendation surfaces rather than falling back to independent booleans.

## Security boundaries

- All components must share the exact progress revision and fingerprint.
- The snapshot does not broaden the answer's selected-work citation scope. Recommendation authorities remain independently responsible for eligibility across works.
- It does not authorize claims, unlock evidence, change progress, open a work or mint navigation handoffs.
- Private cursors, EPUB locators, navigation hashes, evidence IDs and provider payloads remain outside the snapshot.
- The snapshot is screen-memory only. It is not written to conversation history, SQLite, files or provider requests.
- A progress change removes stale messages and clears recommendation state; the next render must compose a fresh snapshot.

## Provider independence and copyright

The contract has no provider SDK, credentials, network client or model payload. Tests use synthetic original strings and existing catalog/manifests only. No private EPUB/XHTML bytes or copyrighted passages are read, copied or uploaded.

## Validation

The dedicated workflow runs:
- continuity snapshot adversarial tests;
- existing recommendation-envelope and conversation-turn regressions;
- static HoidScreen composition assertions;
- trusted screen integration regressions;
- strict TypeScript checking of the contracts, tests and screen.
