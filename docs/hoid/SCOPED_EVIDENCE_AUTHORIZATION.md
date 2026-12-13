# Scoped evidence authorization

## Security invariant

Evidence for a work may be retrieved only after a cryptographically verified progress receipt has been checked against the exact requested work, edition and manifest revision. A chapter count from another work, a plain client object, or an unverified receipt is never an authorization credential.

## Flow

1. Validate the query and required receipt fields.
2. Compare receipt work, edition and manifest identifiers with the query.
3. Invoke the injected `verifyProgressReceipt` trust adapter.
4. Only after successful verification, query the evidence store.
5. Require verified, metadata-only evidence whose complete inclusive chapter range is at or before the receipt's completed chapter.
6. Verify evidence provenance independently; fail closed on errors.

## Adapter contracts

- `verifyProgressReceipt(receipt)`: verifies signature, reader identity, issuer, expiry/revocation policy and integrity. It must return literal `true` only for a trusted receipt.
- `listRecords(query)`: returns metadata-only evidence records scoped to the query.
- `verifyProvenance(record)`: verifies source identity, source revision/checksum and editorial review state.

These adapters must not delegate trust decisions to the generation model. The registry does not implement cryptography or authentication itself; production wiring must supply a real verifier backed by server-held trust material.

## Fail-closed behavior

Invalid scope, missing fields, verifier denial/errors, registry errors, malformed records, unverified provenance and future chapter ranges yield no evidence. Progress from one work cannot authorize another work.

## Copyright and source handling

Store identifiers, edition/manifest metadata, checksums, chapter ranges and private source locators only. Do not store or commit full copyrighted passages. The declared Cosmere and Roshar bibliography is a source catalog, not proof that EPUB bytes or chapter structures were ingested.
