# Scoped evidence authorization

## Security invariant

Evidence for a work may be retrieved only after a cryptographically verified progress receipt is bound to the authenticated reader principal and checked against the exact requested work, edition and manifest revision. The receipt's own `readerId` is a claim, not an authentication source.

## Flow

1. Obtain `authenticatedReaderId` from trusted server-side authentication middleware.
2. Snapshot the query and receipt as plain own-data-property objects before the first asynchronous operation. Accessors, custom prototypes, symbols and unknown fields are rejected.
3. Recursively snapshot evidence locator data as bounded JSON-like values (maximum depth 8 and 256 nodes); reject cycles, sparse arrays, accessors, custom prototypes, symbols and non-finite numbers.
4. Require exact equality between the authenticated principal and `receipt.readerId`.
5. Compare receipt work, edition and manifest identifiers with the query.
6. Invoke the injected `verifyProgressReceipt` trust adapter.
7. Only after successful verification, query the evidence store using the immutable query snapshot.
8. Require verified, metadata-only evidence whose complete inclusive chapter range is at or before the receipt's completed chapter.
9. Verify evidence provenance independently; fail closed on errors.

## Adapter contracts

- `findAuthorized(query, receipt, authenticatedReaderId)`: the third argument must come from the server authentication layer. Never populate it from a request body, query parameter, or receipt.
- `verifyProgressReceipt(receipt)`: verifies signature, reader identity, issuer, expiry/revocation policy and integrity. It must return literal `true` only for a trusted receipt.
- `listRecords(query)`: returns metadata-only evidence records scoped to the query.
- `verifyProvenance(record)`: verifies source identity, source revision/checksum and editorial review state. The record and nested locator supplied to this adapter are immutable snapshots.

These adapters must not delegate trust decisions to the generation model. The registry does not implement cryptography or authentication itself; production wiring must supply a real verifier backed by server-held trust material.

## Fail-closed behavior

Missing authenticated identity, principal/receipt mismatch, mutable or malformed inputs, invalid scope, missing fields, verifier denial/errors, registry errors, malformed records, unverified provenance and future chapter ranges yield no evidence. A valid receipt for one reader cannot be replayed under another authenticated account.

## Copyright and source handling

Store identifiers, edition/manifest metadata, checksums, chapter ranges and private source locators only. Do not store or commit full copyrighted passages. The declared Cosmere and Roshar bibliography is a source catalog, not proof that EPUB bytes or chapter structures were ingested.
