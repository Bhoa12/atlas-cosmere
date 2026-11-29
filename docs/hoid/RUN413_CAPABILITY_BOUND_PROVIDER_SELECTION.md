# Run 413 — capability-bound provider selection snapshots

## Purpose

Close the gap between the provider adapter's documented requirement (protocol-factory snapshot) and its runtime check. A frozen object with the correct shape was previously sufficient to cross the adapter, even if it had been manually assembled or cloned.

## Changes

- The canonical claim-selection request factory brands each immutable request in a module-private WeakSet.
- The provider adapter now requires both the existing closed/frozen structural validation and the in-process factory capability.
- A structural lookalike, cloned request or deserialized request is rejected before transport dispatch.
- A payload-free request-origin issue code identifies the failure without logging candidate text or other request contents.
- The regression test constructs a fully frozen lookalike containing a synthetic protected-source marker and verifies that the transport is never called.
- The provider contract documentation now distinguishes the selector protocol from generation-provider snapshots and states exactly which fields may cross each boundary.

## Security properties

- The selector receives only the canonical request shape: request fingerprint, validated question, intent, approved candidate metadata and bounded selection budget.
- Raw progress, chapter cursors, book scope, EPUB locators, source handles, XHTML and UI state remain local.
- The request fingerprint binds local progress and scope without forwarding those values.
- The response remains an untrusted ID-only selection and is checked against the exact request fingerprint and local runtime budget.
- The WeakSet capability is an origin guard, not editorial approval. The runtime remains responsible for constructing candidates from verified approved claims.
- No private EPUB body or protected passage is added to the repository.

## Validation

The existing provider-adapter conformance workflow runs the adapter, selection protocol and cancellation suites, followed by strict TypeScript checking. This run is not considered validated until that workflow succeeds on the final branch HEAD.

## Isolation

- Branch: feat/hoid-ia-core-run413
- Parent: feat/hoid-ia-core-run412 at 3af1acbe22986f2b49a2d7878341ea5061b2bab3
- Draft PR only; no auto-merge.
- main and earlier feature branches are not write targets.
