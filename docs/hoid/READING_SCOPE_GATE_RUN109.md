# Hoid reading-scope gate — Run 109

## Purpose

Introduce a provider-independent, fail-closed authorization primitive for evidence locators. It compares a locator only against progress for the same stable work ID; chapter/unit ordinals from different works are never compared.

## Contract

- A locator must have a non-empty work ID and source ID and a positive safe-integer unit.
- Missing work progress, malformed progress, or malformed locator denies access.
- Evidence at or before the reader's recorded unit is allowed.
- Later evidence is denied unless an explicit per-work grant exists; the grant cannot be below current progress.
- Empty evidence sets deny. A set is allowed only if every locator independently passes.
- The module authorizes scope only. It does not prove source availability, factual support, citation integrity, or publication atomicity.

## Integration boundary

Call this gate after source provenance validation and before any provider receives evidence. Re-check the progress/grant revision at publication time; this helper is not a transaction and does not prevent time-of-check/time-of-use races. Keep provider adapters outside this module.

## Acceptance cases for integration tests

1. Same-work evidence at current unit: allow.
2. Same-work evidence before current unit: allow.
3. Same-work evidence after progress without grant: deny.
4. Evidence within explicit grant: allow; beyond grant: deny.
5. Unknown work, malformed/zero/unsafe unit, missing source ID: deny.
6. Empty evidence collection: deny.
7. Mixed-work set: each work checked against its own progress; one denial rejects the whole set.
8. Invalid grant below progress: deny rather than silently clamp.

## Source catalog

The supplied Cosmere and Roshar EPUB bibliography remains a catalog of work metadata only. This gate does not parse EPUBs or claim access to passages. Narrative summaries and claims must be generated only from passages actually available to the retrieval layer, with original wording and source locators; unavailable passages must result in abstention.
