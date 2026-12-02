# Run 483 — HoidScreen adapter readiness audit

## Status

Audit and implementation gate only. No navigation or recommendation UI is enabled by this document.

## Findings from the current adapter

The current screen projection (investigationRecommendationScreenAdapter.ts) checks that the execution and rationale are locally branded, that progress/scope match, and that recommendation/rationale counts and claim IDs correspond. Its freshness predicate checks only progress revision and scope fingerprint.

Before action-time navigation is implemented, the following gaps must be closed:

1. **Opaque key stability and collision:** the current key is derived from domain + ":" + topic. It is predictable, may collide if either component contains the delimiter, and is not an authorization token. Replace it with a host-owned, per-execution opaque handle; resolve it only in a private host-side map.
2. **Subject binding:** the projected view does not expose or retain a separately checked subject fingerprint at the screen boundary. The host must bind each handle to the exact subject and reject cross-subject reuse.
3. **Incomplete freshness vector:** current checks omit editorial-registry revision and navigation-manifest revision. Bind both to the handle and compare against authoritative live revisions at action time.
4. **No action capability yet:** the projection currently has no navigation action, which is safe. Do not add a locator or chapter ordinal to the DTO. A future action should accept only the opaque handle and intent, then resolve destination locally after fresh authorization.
5. **Text exposure boundary:** approvedText is suitable only if it is an already-reviewed, original editorial summary. Keep it out of provider prompts and telemetry; enforce size/format limits at the editorial ingestion boundary.
6. **Replay and lifecycle:** define one-time or bounded-lifetime handle semantics, invalidation on progress/scope/registry/manifest changes, and cleanup when the screen session ends. A stale handle must fail closed.

## Required next implementation slice

- Add a host-owned recommendation session registry, not a provider-injected map.
- Mint unpredictable opaque handles per session (cryptographically secure source supplied by the host; do not use Math.random).
- Store bindings privately: subject fingerprint, progress revision, scope fingerprint, editorial revision, manifest revision, authorized claim identity, and allowed action.
- Re-read authoritative reader state and reauthorize on every action; never trust DTO fields as authority.
- Return a neutral unavailable result on missing, stale, reused, ambiguous, or mismatched handles.
- Keep navigation disabled until verified edition manifests and adversarial tests exist.

## Acceptance tests

- delimiter-containing domain/topic values cannot collide;
- handles from another session or subject are rejected;
- stale progress, scope, editorial revision, or manifest revision rejects the action;
- client-supplied chapter, href, claim/evidence IDs, and progress are ignored/rejected;
- replay behavior is explicitly enforced;
- provider output cannot mint or resolve handles;
- failed authorization never invokes the navigation adapter;
- DTO and telemetry contain no raw locator, private path, or evidence ID.

## Source and copyright handling

The supplied Cosmere/Roshar bibliography remains a catalogue only. This audit used repository code/contracts, not private EPUB passages. No EPUB text or protected passage is included. Missing source passages must remain unavailable rather than inferred.
