# Hoid IA Run 389 — capability-bound curated-path presentation

## Objective

Prevent a previously verified curated-path recommendation from remaining visible for one render after the host replaces its trusted recommendation capability while the reader's progress fingerprint is unchanged.

Run 388 already binds every continuity component to the exact progress revision and fingerprint. This run closes the separate capability-identity boundary for curated routes.

## Implementation

- Adds `curatedPathProjectionBinding.ts`.
- A binding is issued only for a locally branded `HoidTrustedCuratedPathRecommendationScreenPort`.
- The binding stores the capability identity in a private `WeakMap`; the port itself never enters React state, a continuity snapshot, message history or persistence.
- Each binding records the exact progress revision/fingerprint and curated request generation.
- `HoidScreen` commits ready projections and fixed-copy abstentions only through the binding factory.
- The render path requires the exact current trusted port, live progress identity and request generation before ranking or composing a curated recommendation.
- Port replacement, progress changes, request supersession and cancellation invalidate the prior binding.

## Race closed

React effects run after a render. Previously, when the host replaced the trusted curated-path port, the old projection could still satisfy the progress-only check during the render before the clearing effect ran.

The screen now compares the private binding against the new port identity synchronously during render. The old projection is excluded immediately, even when the progress revision and fingerprint are unchanged. The effect then aborts pending work and clears the old state.

## Security properties

- Structurally compatible but unbranded ports are rejected.
- JSON-restored bindings are not trusted.
- Accessor-backed records and unknown properties are rejected without invoking getters.
- A different port, revision, fingerprint or generation makes the binding stale.
- The binding is ephemeral and non-serializable by design.
- The signed host port remains responsible for route signatures, anti-rollback state, editorial evidence and live progress validation.
- This change does not authorize claims, unlock evidence, open a work or change reading progress.

## Validation

The dedicated workflow runs:
- binding unit tests;
- curated host-port regression tests;
- continuity snapshot and recommendation regressions;
- static HoidScreen integration assertions;
- strict TypeScript compilation.

No copyrighted EPUB passages or XHTML are read, copied or uploaded. Tests use synthetic progress digests and the existing branded-port factory.

## Isolation

- Branch: `feat/hoid-ia-core-run389`
- Base: `feat/hoid-ia-core-run388`
- Draft PR only; no automatic merge.
- `main` is not a target and receives no writes.
- PR #281 / Run 388 remains open and unchanged.
