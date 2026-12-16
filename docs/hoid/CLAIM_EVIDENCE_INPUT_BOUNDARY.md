# Claim/evidence input boundary

The claim authorization core expects normalized data, but JavaScript callers can supply sparse arrays, accessors, class instances, symbol properties, custom array properties, or unbounded collections. This boundary snapshots and validates those values before calling the core.

## Guarantees

- Accepts only plain data objects with exact allow-listed keys.
- Rejects getters/setters without invoking them.
- Rejects sparse, accessor-backed, decorated, or oversized arrays.
- Bounds claims, evidence records, source units, evidence references, and work progress entries.
- Copies reader progress into fresh null-prototype maps before authorization.
- Preserves the underlying fail-closed chapter, work, and edition checks.

## Non-guarantees

This is not authentication. The caller must obtain progress from a server-authoritative identity/session service. It does not prove that evidence entails a claim, discover omitted semantic dependencies, establish independence between evidence records, or provide transactional publication. Those remain separate runtime/reviewer/persistence responsibilities.

Only identifiers and chapter ordinals enter this boundary. Do not pass EPUB bytes, excerpts, summaries, or embeddings here.
