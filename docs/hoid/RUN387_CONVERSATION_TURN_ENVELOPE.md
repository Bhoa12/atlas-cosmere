# Hoid IA Run 387 — atomic conversation turn envelope

## Objective

Compose a completed narrative answer, its character follow-up questions and any accumulated-investigation links into one immutable, progress-bound presentation unit.

The previous screen model stored these three surfaces independently. Run 387 makes their shared progress and reading-scope requirements explicit at the commit boundary.

## Contract

`src/hoid/conversationTurnEnvelope.ts` defines `HoidConversationTurnEnvelope`:

- one canonical `HoidNarrativeAnswerEnvelope`;
- the exact progress revision and SHA-256 fingerprint inherited from that answer;
- optional character follow-up questions;
- optional spoiler-safe investigation-context presentation.

The envelope is created only from runtime-branded local projections. Narrative answers are branded by the canonical answer projector. Investigation context is branded by the trusted local presenter. JSON-restored or structurally similar objects do not retain those brands.

## Cross-component consistency

- The answer and investigation context must share the exact progress revision and fingerprint.
- The context scope fingerprint must be recomputed from the answer's exact selected-work scope.
- Every investigation-context source must belong to that scope, match the canonical bibliography title, and resolve to an indexed chapter in the reading manifest.
- Follow-up dimensions must be unique and belong to the closed character-evolution taxonomy.
- Every follow-up citation must be an exact member of the answer's already-approved citation set.
- Unknown fields, accessors, sparse arrays, malformed text, stale scopes and unbranded projections are rejected.

The envelope is a presentation contract, not an authorization grant. It cannot authorize claims, unlock evidence, change progress, open an EPUB, or select a recommendation.

## Screen integration

`HoidScreen` now stores one `turnEnvelope` instead of independently storing `answerEnvelope`, `preguntasSugeridas` and `contextLinks`.

The envelope is composed only after the normal final progress check, the completed-investigation ledger commit, the trusted context presentation and the canonical answer projection. If composition fails, the screen discards the entire narrative turn and shows a fixed neutral notice.

The renderer reads citations, epistemic segments, follow-up questions and investigation links only from the envelope. It still checks the message's live progress scope before preparing a context follow-up.

## Persistence and privacy

The envelope remains an in-memory UI projection. The existing conversation-history snapshot codec retains only its canonical message fields and does not persist answer envelopes, context links, follow-up metadata, evidence IDs, EPUB locators or source passages. A restored conversation therefore cannot rehydrate an old branded envelope; current progress and trusted presenters must produce a fresh one.

Investigation history remains screen-scoped and metadata-only. Hashes are pseudonymous, not irreversible anonymization.

## Provider independence and copyright

The new contract has no provider SDK, model selector, network client, credentials or provider payload. It uses only local contracts, the verified bibliography and chapter manifests.

The bibliography remains metadata-only. Tests use synthetic original text and existing index metadata. No private EPUB/XHTML bytes or copyrighted passages are copied or uploaded.

## Validation

The dedicated workflow runs:
- conversation turn-envelope tests;
- narrative answer envelope regressions;
- investigation-context presenter and conversation-boundary tests;
- trusted HoidScreen integration assertions;
- strict TypeScript checking of the changed contracts and screen.

The run is considered validated only when all checks pass on the final branch HEAD.
