# Claim/evidence input boundary

The claim authorization core expects normalized data, but JavaScript callers can supply sparse arrays, accessors, class instances, symbol properties, custom array properties, or unbounded collections. This boundary snapshots and validates those values before calling the core.

## Guarantees

- Accepts only plain data objects with exact allow-listed keys.
- Rejects ordinary own getters/setters without invoking their getter/setter functions.
- Rejects sparse, accessor-backed, decorated, or oversized arrays.
- Bounds claims, evidence records, source units, evidence references, and work progress entries.
- Copies reader progress into fresh null-prototype maps before authorization.
- Preserves the underlying fail-closed chapter, work, and edition checks.

## Important JavaScript limitation

This is an input-shape validator, not a sandbox for arbitrary hostile JavaScript objects. Reflection operations such as `Object.getPrototypeOf`, `Reflect.ownKeys`, and `Object.getOwnPropertyDescriptor` can invoke Proxy traps. The boundary catches thrown inspection errors, but it cannot guarantee that traps on a Proxy have no side effects.

Therefore the production adapter MUST decode request data from a trusted transport boundary (for example, bounded JSON parsed by the server) and pass only those newly parsed data values here. Never pass arbitrary plugin objects, provider SDK instances, application objects, or caller-created in-process references. If the source is not transport-decoded plain data, reject it before this function or isolate it in a separate process.

## Non-guarantees

This is not authentication. The caller must obtain progress from a server-authoritative identity/session service. It does not prove that evidence entails a claim, discover omitted semantic dependencies, establish independence between evidence records, or provide transactional publication. Those remain separate runtime/reviewer/persistence responsibilities.

Only identifiers and chapter ordinals enter this boundary. Do not pass EPUB bytes, excerpts, summaries, or embeddings here.
