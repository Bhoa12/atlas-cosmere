# Authorized evidence repository contract

The repository is the persistence boundary between admitted-evidence authorization and a provider-specific opaque-handle store.

Port: readSourceHandles({ readerId, workId, sourceId, editionId, expectedRevision }) returns { revision, handles }.

Reader, work, and exact edition are mandatory. The store must independently enforce reader/work isolation; a caller-supplied grant is not a database security boundary. Authorization and source-lineage checks run before any store call. The store returns opaque handles only, never book text, excerpts, embeddings, or generated summaries. Missing scope, stale revision, malformed or duplicate handles, and storage failures deny the request.

The PostgreSQL implementation uses an injected pg-compatible pool and RLS. See docs/hoid/postgres-evidence-store.md and migrations/hoid/001_opaque_evidence_handles.sql. The runtime role must not own the tables or have BYPASSRLS.

A content gateway is still required before narrative text can be returned. Opaque handles are not authorization tokens.
