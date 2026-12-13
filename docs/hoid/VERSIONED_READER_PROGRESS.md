# Versioned reader progress

## Purpose
Persist each reader's disclosure frontier independently for the exact tuple (reader, work, edition, manifest revision). The model provider never owns or writes this state.

## Trust boundary
- `authenticatedReaderId` must come from trusted server authentication middleware.
- Client-supplied reader IDs are ignored.
- Work, edition and manifest identifiers must come from a verified catalog.
- Chapter numbers are structural locators, not proof that an EPUB was ingested or its chapter map verified.
- The PostgreSQL adapter requires a node-postgres-compatible pool. Credentials and migrations remain server-side.

## Concurrency
Updates carry `expectedRevision`. The PostgreSQL adapter acquires a transaction-scoped advisory lock for the exact progress key, reads the current revision, then inserts or updates in one transaction. A stale revision returns conflict and never overwrites newer progress. The domain service rejects backward movement; any future correction workflow must be explicit and audited.

The answer publisher must compare the same authoritative revision inside its publication transaction. A successful progress write alone does not authorize an answer.

## Limitations
This PR supplies a repository, PostgreSQL adapter and schema migration. It does not configure a database, run migrations, authenticate users, ingest EPUBs, verify source manifests, or integrate the repository into Expo. In-memory tests validate domain behavior; PostgreSQL concurrency still needs testing against a disposable real database before production.

No private EPUB bytes, excerpts, chapter counts, summaries or narrative facts are included.
