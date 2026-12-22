# Authorized evidence repository contract

This adapter is the persistence boundary between the admitted-evidence resolver and a future database/vector-index implementation.

## Security boundary

- Authorization is evaluated before the persistence adapter is called.
- The adapter receives only a source identifier, exact edition identifier, and expected index revision.
- The adapter returns opaque evidence handles and an index revision; it must never return book text, excerpts, embeddings, or generated summaries.
- Any missing source, malformed handle list, duplicate handle, storage exception, or revision mismatch fails closed.
- The adapter is provider-neutral. PostgreSQL, SQLite, or another store can implement the same port without changing spoiler policy.
- Store implementations must enforce tenant/reader isolation independently; the caller's reader grant is not a substitute for database authorization.

## Port

`readSourceHandles({ sourceId, editionId, expectedRevision })` returns:

```js
{ revision: "index-r7", handles: ["ev-001", "ev-002"] }
```

The revision must equal the caller's expected revision. Handles are opaque identifiers only.

## Deliberate limitation

This module does not fetch or expose narrative content. A subsequent evidence-content gateway must accept a server-issued, short-lived authorization capability, re-check reader/work/edition/progress and source lineage, and return only the minimum permitted excerpt or an original summary. Do not treat opaque handles as authorization tokens.

## Tests

Run with Node's built-in test runner:

```sh
node --test packages/hoid-core/authorized-evidence-repository.test.mjs
```
