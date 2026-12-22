# Live PostgreSQL RLS integration

This workflow runs the opaque evidence-store adapter against an ephemeral PostgreSQL 16 service. It applies the repository migration, creates a separate non-owner runtime role without BYPASSRLS, grants only schema usage and SELECT, seeds synthetic opaque handles for two readers, and verifies row isolation through the actual adapter.

The test also checks that a query without transaction-local reader/work settings sees no rows and that a stale expected index revision is rejected. All fixtures are synthetic metadata and opaque identifiers; no EPUB bytes, book text, excerpts, summaries, or embeddings are used.

The runtime role is deliberately not the table owner. The migration role owns the tables and the runtime role receives only SELECT. This is a CI conformance test, not a production deployment or authentication system. In production, readerId and workId must be derived by trusted server-side composition from the authenticated session; RLS settings are defense in depth, not a substitute for authentication or database credential isolation.

Run locally with PostgreSQL 16 and the pg driver installed:

```sh
HOID_TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/hoid_test node scripts/hoid/postgres-evidence-store.integration.mjs
```
