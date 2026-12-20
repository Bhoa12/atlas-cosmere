# Claim/evidence gate

This provider-neutral, metadata-only gate checks whether each generated claim
is connected to at least one verified evidence record within the server-owned
reader, work, edition, and progress-revision boundary.

## Required invariants

- The trusted boundary is supplied by the authenticated server, never mobile input.
- Work, edition, reader, and progress revision must match exactly.
- Evidence must be marked verified and neither it nor its lineage may be quarantined.
- Evidence unit order must not exceed the trusted reading boundary.
- Every claim must reference existing evidence; orphan evidence is rejected.
- Unknown fields, accessors, sparse arrays, duplicate IDs, and malformed records fail closed.

## Scope

The module validates provenance metadata only. It does not judge whether prose
is semantically entailed by evidence, detect spoilers in natural language,
authenticate users, read EPUB files, or replace source-access/RLS checks.
A separate semantic claim reviewer and final publication transaction remain
mandatory. Never treat a successful result as permission to publish by itself.

No private EPUB bytes, excerpts, summaries, or embeddings belong in this module.
