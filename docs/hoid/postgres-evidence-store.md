# PostgreSQL opaque evidence store

The adapter implements the evidence-store port using an injected pg-compatible pool. No driver is imported; the composition root selects the provider.

Each read requires reader, work, source, exact edition, and expected revision. It opens a read-only transaction, installs reader/work scope using transaction-local set_config, and issues a parameterized query. PostgreSQL RLS independently enforces reader/work isolation.

The adapter compares the database revision with the caller's expected revision before commit. A mismatch, malformed handle, duplicate handle, missing index, or query error rolls back and returns no handles. This is a stale-snapshot fence; the caller must still revalidate progress and authorization at final publication.

The runtime role must not own these tables and must not have BYPASSRLS. The migration enables and forces RLS on both tables. Apply migrations/hoid/001_opaque_evidence_handles.sql using a controlled migration role, then grant the runtime role only the required SELECT privileges.

Only opaque evidence handles and index revisions are stored. No book text, excerpts, embeddings, or generated summaries are stored. A separate content gateway must re-authorize current progress before returning narrative material.

Tests use a deterministic pg-compatible fake. A live PostgreSQL integration test remains required before production.
