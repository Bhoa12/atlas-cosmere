# Claim–evidence link integrity

`validateClaimEvidenceLinks` checks structural links between generated claim IDs and evidence IDs before later authorization stages.

## Contract

- Every claim must have a unique ID and at least one evidence ID.
- Every referenced evidence ID must exist; evidence IDs must be unique.
- Each evidence record must be explicitly marked verified and carry work, edition, resource, and locator identifiers.
- Malformed input or missing provenance fails closed.

## Limits

A `links_valid` result means only that supplied links are structurally complete. It does **not** establish that the source was actually read, that evidence entails the claim, that the locator is valid in the EPUB, or that material is spoiler-safe. Those remain separate source-verification, entailment, and spoiler-policy responsibilities. Do not treat this result as publication authorization.

The module stores no narrative text and is provider-neutral.
