# PostgreSQL progress store adapter

This adapter implements the storage port consumed by `createProgressRepository`.
It accepts an injected `query(sql, parameters)` function, so the Hoid domain
module does not import `pg`, an ORM, or any database SDK.

## Guarantees and limits

- Reads are parameterized and return an envelope or `null`.
- Compare-and-swap is one conditional PostgreSQL upsert, not an application
  read-then-write sequence.
- A successful write is reported only when PostgreSQL returns one row.
- The adapter does not authenticate readers, sign envelopes, or verify
  signatures. Those responsibilities remain in the authenticated service and
  repository verifier.
- The adapter expects a driver result with a `rows` array (for example, node-postgres).
- The migration is explicit and must be applied by deployment tooling.

## Integration

Construct the adapter with a server-owned database query function, then inject
it into `createProgressRepository({ store, verifyEnvelope })`. Never bundle this
module or database credentials into the Expo client.

## Tests

`node --test src/hoid/progress/postgresProgressStore.test.cjs`

Tests use a deterministic fake query adapter. A real PostgreSQL integration
test is still required before production deployment.
