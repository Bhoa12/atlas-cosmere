# Run 486 — hostile proxy inputs fail closed

The action registry accepts host-created authorization snapshots and reader actions.
Even when callers are expected to be trusted, JavaScript proxies can throw from
reflection traps or report unstable object structure. Validation must therefore
be exception-safe.

## Change

- Wrap snapshot/action structural inspection in a fail-closed guard.
- A throwing proxy is treated as invalid during issuance.
- A throwing live snapshot is rejected as `invalid-live-snapshot`; its known
  one-shot handle remains consumed.
- Add adversarial tests for throwing `getPrototypeOf` and `ownKeys` traps.

This is defense in depth, not a replacement for the host boundary. Only trusted
host code should call `issue`; it must still verify the recommendation and the
manifest before issuing a handle. The reader must revalidate the locator when
performing navigation.

## Limitations

The registry remains in-memory and session-local. Handle entropy is a host
responsibility; string length and uniqueness checks do not prove randomness.
No EPUB content or narrative claims are included.
