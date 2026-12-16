# Provenance schema/runtime parity

The JSON Schema and the dependency-free runtime validator enforce the same lifecycle boundary. Neither layer treats a declared catalogue entry, verified metadata, or a parsed chapter structure as narrative evidence.

| Lifecycle | Access | Ingestion requirement | Narrative authorization |
|---|---|---|---|
| declared_not_located | unavailable | not_started | disabled |
| located_unverified | any declared access state | status recorded | disabled |
| verified_metadata_only | metadata-only boundary | status recorded | disabled or metadata_only |
| structure_verified | structure only | status recorded | disabled or metadata_only |
| evidence_indexed | local_bytes_verified | evidence_indexed plus hashes, unit count and timestamp | disabled or evidence_scoped |
| quarantined | never trusted by this contract | status recorded | disabled |

The evidence_indexed state means evidence is available for claim review; it does not itself authorize a claim. Reader progress, work/edition scope, cross-work dependencies and atomic publication remain separate mandatory gates.

The schema test guards the conditional lifecycle invariants without adding a third-party runtime dependency. The focused workflow runs the existing provenance contract tests, adversarial runtime validator tests and schema parity tests together.

No EPUB bytes, excerpts, chapter text, plot summaries or embeddings are stored in this change.
