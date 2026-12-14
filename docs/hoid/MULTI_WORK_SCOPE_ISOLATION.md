# Multi-work reading-scope isolation

This provider-neutral module keeps progress independent for every exact
(work, edition) pair. It does not infer a reading order between books.

## Contract
- Reader identity must come from server authentication.
- Each scope has its own completed unit, revision, and manifest hash.
- Duplicate work/edition pairs are rejected as ambiguous.
- Evidence must match reader, work, edition, and manifest provenance.
- Evidence intervals must end at or before that work's own completed unit.
- Unverified, malformed, cross-reader, and stale-manifest evidence is denied.

Persistence adapters must construct scopes from authenticated server-side
records. Client-supplied progress is never authoritative.

This is an authorization primitive, not a semantic spoiler detector or a
factual-entailment verifier. Those remain mandatory independent gates.
Unit identifiers must come from a verified edition-specific reading manifest;
chapter numbering must not be inferred from a title or an unverified EPUB TOC.
