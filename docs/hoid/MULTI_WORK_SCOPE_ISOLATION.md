# Multi-work reading-scope isolation

This module provides a deterministic boundary for readers whose progress spans
multiple Cosmere works. It does not infer a reading order between books.

## Contract

- The caller supplies a reader identity obtained from server authentication.
- Every scope is keyed by the exact pair `workId + editionId`.
- Each scope carries its own completed unit, revision, and manifest hash.
- Duplicate work/edition pairs are rejected as ambiguous.
- Evidence must carry matching reader, work, edition, and manifest provenance.
- Evidence intervals must end at or before that work's own completed unit.
- Unverified, malformed, cross-reader, and cross-manifest evidence is denied.

The module is provider-neutral and has no database or network dependency. A
persistence adapter must construct the scope set from authenticated server-side
records; client-supplied progress must never be passed as authoritative input.

## Limitations

This is an authorization primitive, not a semantic spoiler classifier. It
cannot determine whether a sentence indirectly reveals a future event, nor
does it establish factual entailment. Those remain separate mandatory gates
before publication. Unit identifiers must be assigned by a verified,
edition-specific reading manifest; chapter numbering must not be guessed from
book titles or EPUB table-of-contents labels.
