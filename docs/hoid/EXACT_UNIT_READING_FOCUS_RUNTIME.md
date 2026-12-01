# Exact-unit reading focus runtime — Run 454

## Purpose

Run 453 introduced a pure exact-unit focus resolver for the v3 progress ledger. Run 454 adds the application-facing coordinator and a native Expo runtime that reuse the same SQLite database provider as the existing Hoid progress stack.

The new layer connects durable v3 progress to a safe book/chapter/ordinal projection. It does not replace the legacy v2 screen focus or activate narrative knowledge.

## Provider-neutral coordinator

\`HoidExactUnitReadingFocusCoordinator\` depends on the existing \`HoidUnitProgressCoordinator\`, not on Expo, SQLite, React Native, a model SDK, or a network service.

- \`refresh(selectedBookId?)\` always refreshes durable v3 progress before resolving focus.
- Multiple active works require an explicit \`selectedBookId\`; the coordinator never chooses by array order.
- A progress-change event clears the current focus immediately and publishes \`stale\`.
- A stale focus is never returned as \`ready\`; a fresh durable read is required.
- Concurrent refreshes use latest-request-wins semantics.
- \`dispose()\` releases only the focus subscription and never disposes the shared progress coordinator.

## Display projection and privacy

The public focus view contains only the work ID/title, progress status, chapter label, exact ordinal, ambiguity marker, completed prefix and chapter-tracking coverage.

It deliberately omits:

- progress revision and fingerprint;
- edition and manifest fingerprints/IDs;
- cursor objects and unit IDs;
- EPUB locators;
- evidence IDs, claims and narrative text.

\`authorizationEffect\` is always \`none\`. The projection is descriptive metadata, not a spoiler permission or evidence grant. The trusted exact-unit answer host must independently re-authorize every claim and citation.

## Native runtime ownership

\`getExpoHoidUnitProgressRuntime()\` obtains the same process-wide database handle through \`getExpoHoidDatabase()\`. It creates one v3 store, one v3 progress coordinator and one focus coordinator per process. It does not open or close a second database handle.

Creating the runtime does not read or write progress. The first explicit \`refresh()\` invokes the existing v2-to-v3 store migration path, which atomically preserves the v2 source and records its migration receipt. Callers must not trigger that refresh implicitly during module import or while rendering.

The runtime is native-only. Web remains unavailable because the current storage contract requires exclusive SQLite transactions.

## Integration status

This run does not wire v3 progress into \`HoidTrustedScreenHost\`, \`HoidScreen\`, \`CosmereContext\`, or \`App.tsx\`. The production screen continues using the existing v2 progress adapter and trusted bootstrap remains unconfigured unless real platform trust dependencies are supplied.

The new runtime is an explicit, independently tested composition boundary. A later integration must:
1. obtain this shared runtime;
2. present the migration and progress-selection UX before the first refresh;
3. bind the selected work and exact ordinal to the conversation scope;
4. revalidate progress before dispatch and before presentation;
5. keep the exact-unit answer host as the sole spoiler authority.

## Copyright and source boundaries

The coordinator consumes only the verified reading manifest and v3 progress metadata. It does not open EPUB files, extract chapter bodies, create summaries, or upload private source content.
