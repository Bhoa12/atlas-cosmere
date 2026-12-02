# Hoid IA Run 485 — One-shot action handle hardening

## Changes
- Reserve every issued handle for the lifetime of the registry, including consumed handles. A faulty or repeating factory can no longer reissue a consumed bearer token.
- Catch handle-factory failures and fail closed.
- Validate snapshot/action inputs as plain objects with exact own data properties. Accessors are rejected without invocation; unexpected keys and custom prototypes are rejected.
- Add regression tests for consumed-handle reissuance, accessor-backed input, and entropy-factory failure.

## Security boundary
The host still must supply unpredictable handles from a cryptographically secure source, issue them only after verified-manifest authorization, fetch live context from authoritative reader/editorial state, and route the returned action through the trusted reader API. This in-memory registry is session-local; it is not a distributed replay store.

No provider is granted action authority. No EPUB text, locator payloads, or Cosmere claims are added to the repository.

## Validation
Tests are added but have not been executed in this environment. CI must validate the final branch HEAD before this change is considered complete.

## Isolation
- Branch: `feat/hoid-ia-core-run485`
- Base: `feat/hoid-ia-core-run484`
- Draft PR; no auto-merge.
- No changes to `main` or other branches.
