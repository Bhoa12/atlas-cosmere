# Hoid — narrative dependency graph (v1)

## Purpose
Represent cross-work narrative relationships without storing or reproducing copyrighted passages. Each edge is a claim whose disclosure requires explicit reading thresholds across every relevant work and edition.

## Contract
An edge contains:
- stable `edgeId`;
- `fromWorkId` and `toWorkId`;
- a controlled relation type;
- one or more edition-specific `gates` (`workId`, `editionId`, `throughUnit`), including at least one gate for both endpoint works;
- opaque `evidenceIds` resolving only to separately authorized, provenance-checked evidence;
- a review `status`.

Only `verified` edges can be disclosed. Draft, quarantined, unknown, malformed, and unprovenanced edges are denied.

## Disclosure rule
For every gate, trusted progress for the exact work+edition must exist and its `completedThrough` ordinal must be at least `throughUnit`. The progress revision must exactly match a current revision obtained from the authoritative progress repository in the same request. All gates are conjunctive (AND), never alternatives. Missing progress, stale revisions, unknown editions, or invalid objects fail closed.

The caller supplies both `progressByEdition` and `currentRevisions` maps from the authenticated progress repository. Do not accept client-supplied progress as authoritative. Re-check the progress revision immediately before publication; if it changed, discard the answer and evaluate again.

## Important boundaries
- Unit ordinals are edition-specific and must come from an imported table of contents; never infer chapter numbers across editions.
- A relation is not proof: `evidenceIds` must resolve to authorized evidence with provenance and semantic support.
- This module decides disclosure eligibility only. It does not generate prose, fetch passages, or call an LLM provider.
- Unknown cross-work prerequisites must be represented as additional gates or the edge remains quarantined.
- Do not use this graph to infer reading order automatically. Recommendations require a separate policy and explicit reader preferences.
- No EPUB content or verbatim passages belong in this index.

## Validation
Run with Node's built-in test runner:
`node --test packages/hoid-core/narrative-dependency-graph.test.mjs`

Twelve tests cover multi-work gates, missing/stale progress, edge status, edition validation, duplicate IDs, hostile object properties, intrinsic Map reads, and fail-closed Proxy behavior. The module is provider-neutral and has no runtime dependencies.


## Trusted progress repository adapter

The low-level evaluator is a pure policy function and is **not** an authentication boundary: callers must never pass client-provided maps to it. Server request handlers should use `evaluateNarrativeDisclosureForReader` from `narrative-progress-repository-adapter.mjs` instead. Its repository port must be created in the server composition root and implement `readCurrentForReader({ readerId, workEditions })`. That method must authenticate/authorize the reader and read progress plus current revisions consistently in one database snapshot/transaction. The adapter reads progress for all gates, resolves the complete evidence ID set through `readAuthorizedEvidenceForReader({ readerId, evidenceIds, workEditions })`. That evidence port must return a `Set` containing exactly the requested IDs, and may include an ID only after source authorization, provenance, quarantine, and semantic review have passed. Missing, extra, or unauthorized evidence fails closed. After evidence resolution, progress and revisions are read again; any changed revision or newly crossed boundary denies disclosure before generation. Both ports belong only in the server composition root and must enforce reader authorization server-side. Re-check progress revision again inside the final publication transaction; this adapter alone does not provide publication atomicity.

Additional adapter tests cover consistent progress retrieval, missing capabilities, repository failures, malformed snapshots, rejection of caller-supplied maps, incomplete or mismatched evidence authorization, native Map/Set intrinsic use against hostile subclass overrides, and fail-closed behavior for proxied collections. Run both suites with:
`node --test packages/hoid-core/narrative-dependency-graph.test.mjs packages/hoid-core/narrative-progress-repository-adapter.test.mjs`


## Repository port and snapshot boundary hardening

The adapter accepts only own data-property methods on repository port objects; inherited methods and getter-backed capabilities are rejected. It captures each method once before the first await and invokes that captured function with the original repository as `this`. Progress snapshot fields and the evidence Set are also read only from own data descriptors. This prevents accessors from changing repository behavior between capability validation and use. Repository ports remain trusted server composition-root objects: this is not a sandbox for hostile Proxies or arbitrary in-process code. Native Map/Set intrinsics still bypass subclass method overrides, and incompatible proxied collections fail closed.

The adapter regression suite additionally checks inherited ports, getter-backed port methods, and getter-backed snapshot fields. Run both focused suites with the command above.
