# Cross-work claim authorization

A claim is publishable only when every declared narrative dependency is backed by a verified work, verified edition, and verified reader progress for that same edition.

## Contract

`authorizeClaim(claim, progressByWork, catalogByWork)` returns a stable allow/deny decision. Each dependency declares `workId`, `editionId`, and the highest `maxUnitOrdinal` needed to understand the claim. Ordinals are zero-based structural reading units from the verified edition manifest; they are not inferred from page counts.

The progress authority must supply a verified position for every dependency. Missing progress, an edition mismatch, an unverified catalogue entry, malformed ordinals, or a required unit beyond progress denies the claim.

## Security boundary

- No publication-order or in-world chronology inference is performed.
- Unknown cross-work dependencies must be represented before this gate; this module cannot discover semantic dependencies by itself.
- A semantic reviewer must produce the dependency set, and the final publisher must revalidate the progress revision immediately before atomic publication.
- The caller must pass server-authoritative snapshots, not client-supplied progress.
- Denial of one claim must cause the response assembler to omit/rewrite it and re-review the complete response; it must never silently expose the claim.

## Limits

This is a deterministic authorization primitive, not a complete spoiler classifier, authenticated service, database transaction, or EPUB ingester. Production integration still requires immutable evidence digests, authenticated reviewer provenance, and transactionally revalidated progress.
