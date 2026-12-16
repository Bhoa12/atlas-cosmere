# Provenance schema/runtime parity

The JSON Schema and runtime validator enforce identical lifecycle boundaries. A catalogue declaration, located-but-unverified file, verified metadata, or parsed chapter structure is never narrative evidence.

| Lifecycle | Access | Ingestion | Narrative authorization |
|---|---|---|---|
| declared_not_located | unavailable | not_started | disabled |
| located_unverified | local_bytes_unverified | not_started | disabled |
| verified_metadata_only | metadata_only or a separately verified access state | recorded | disabled or metadata_only |
| structure_verified | verified structural access | recorded | disabled or metadata_only |
| evidence_indexed | local_bytes_verified | evidence_indexed plus hashes, unit count and timestamp | disabled or evidence_scoped |
| quarantined | retained only for audit; never served | must not be evidence_indexed | disabled |

The `local_bytes_unverified` access value is deliberately distinct from `local_bytes_verified`: finding a file is not proof of its integrity. Quarantine is terminal for serving purposes; retained metadata may support audit, but indexed evidence cannot be exposed from that record.

Even `evidence_indexed` does not authorize a claim by itself. Reader progress, work/edition scope, cross-work dependencies, semantic claim review and atomic publication remain mandatory independent gates.

The schema tests assert the lifecycle invariants and the runtime tests exercise equivalent rejection codes. These checks do not replace a full JSON Schema engine test or integration tests against the production persistence adapter.

No EPUB bytes, excerpts, chapter text, plot summaries or embeddings are stored in this change.
