# Hoid source evidence snapshots

This adapter hardens the source-verification contract without changing its existing API.

## Invariants

- Evidence is copied into a null-prototype record and frozen.
- Only own data properties with JSON primitive values are accepted.
- Symbols, accessors, nested objects, arrays, non-finite numbers, unknown fields, and fields from future stages are rejected.
- Each state requires all evidence fields accumulated up to that state.
- Advancing a source adds only fields owned by the next stage; previously verified fields cannot be overwritten.
- Public candidates remain at `declared-index`; they cannot be promoted to privately ingested EPUBs.

## Stage-owned fields

| Stage | Fields |
|---|---|
| declared-index | catalogEntryId |
| located | storageRef, byteLength, sha256 |
| parsed | containerFormat, packageDocumentPath |
| manifest-verified | manifestDigest, unitCount |
| indexed | indexDigest, indexedUnitCount, contentPolicy |

The adapter delegates semantic validation and source-class policy to
`sourceVerificationContract.cjs`. It does not read EPUB bytes or claim that any
private source has been located or parsed.

## Verification

Run:

```sh
node --test src/hoid/catalog/sourceEvidenceSnapshot.test.cjs
```

This layer stores only structural evidence. It does not store copyrighted book text.
