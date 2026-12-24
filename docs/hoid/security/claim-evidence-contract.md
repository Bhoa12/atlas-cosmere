# Hoid claim/evidence contract

## Purpose
This provider-neutral boundary checks whether generated claims are traceable to evidence
authorized for the reader's current book, edition, manifest and confirmed reading frontier.
It is not a semantic entailment engine.

## Contract
A request contains a verified reading context (bookId, editionId, manifestId,
frontierOrdinal, progressVerified), claims with unique IDs and explicit types
(fact, interpretation, theory), non-empty text and one or more evidence IDs, plus
evidence records with matching identifiers, non-negative unit ordinals, verified
provenance, explicit authorization and book-local scope.

The verifier rejects malformed, cross-book, cross-edition, cross-manifest, unverified,
future or non-local evidence. It fails closed.

## Security properties
- Rejected results expose only claim IDs and reason codes, never claim text or evidence payloads.
- Accessor-backed records and sparse arrays are rejected.
- No provider SDK, network call, database or EPUB content is required.
- Structural traceability does not prove semantic entailment. A later semantic validator
  must check entailment and narrator attribution before publication.
- Interpretations and theories remain explicitly typed and must not be presented as facts.

## Integration order
1. Obtain authenticated progress on the server.
2. Retrieve evidence and apply the reading-context policy.
3. Generate a structured claim envelope through a provider adapter.
4. Run this structural verifier.
5. Run semantic entailment and narrator-attribution checks.
6. Revalidate progress before atomic publication.

Until steps 4–6 are integrated, this is a standalone contract, not end-to-end spoiler protection.
