# Narrative authorization policy

## Purpose
This module is a deterministic, provider-independent authorization gate for retrieved evidence. It does not generate answers, infer chapter order, or decide semantic spoiler risk. It must run on the server after loading progress from the authenticated reader's trusted repository.

## Trust boundaries
- `readerId` and progress snapshots are server-derived. Never accept them as authority from the mobile client.
- Evidence metadata must be produced by a verified ingestion/indexing pipeline.
- The model receives only evidence that passes this gate. Model output is still untrusted and requires claim-level validation plus semantic spoiler review before publication.

## Authorization rule
Every evidence item must match a progress snapshot on reader, work, edition, and manifest hash. Its inclusive `endOrdinal` must not exceed the snapshot's `maxAuthorizedOrdinal`. Missing, ambiguous, unverified, mismatched, or malformed inputs deny the entire set (fail closed).

The ordinal is a stable, ingestion-verified reading unit, not a guessed chapter number. EPUB navigation labels and chapter ordinals must be established by the private-source ingestion process before this policy can be used.

## Important limitations
This gate prevents retrieval beyond a verified reading boundary; it is not by itself a semantic spoiler detector. Cross-book causal revelations, identities, implications, and recommendation leakage require a separate spoiler classifier and adversarial evaluation. Publication must re-read progress revisions transactionally (compare-and-swap) after generation.

## Local test
`node --test src/hoid/security/narrativeAuthorization.test.cjs`

No EPUB body text is stored or included by this change.
