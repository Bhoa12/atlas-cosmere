# Claim-to-evidence validation

## Position in the response pipeline

Run after provider output has been parsed and after `authorizeEvidence` has approved the retrieval set. The provider response is untrusted. Each factual, interpretive, or recommendation claim must carry at least one evidence ID from that exact authorization result.

## Contract

`validateClaims({ authorization, claims })` returns a fail-closed result. It rejects missing authorization, empty claims, malformed claims, unsupported claim kinds, duplicate IDs, empty references, and any evidence ID not present in the authorization set. The returned object contains claim IDs, kinds, and immutable evidence references—not generated prose.

## Limits

This gate establishes traceability only. It does not prove that a cited passage entails a claim, classify semantic spoilers, or decide whether a cross-book implication is safe. Those require entailment review and a separate spoiler policy. Never publish solely because this function returns `allowed: true`.

## Test

Run `node --test src/hoid/security/claimEvidenceValidation.test.cjs`.
No private EPUB text is included.
