# Run 487 — Snapshot authorization data without proxy reads

## Finding

The action registry validated descriptors but then read properties through ordinary property access and spread syntax. A Proxy can report benign data descriptors while its `get` trap returns different values. That creates a validation/copying time-of-check-to-time-of-use gap: the registry may store values different from those it validated.

## Change

- Read own keys and property descriptors once inside a fail-closed reflection boundary.
- Reject accessors, unexpected keys, and non-plain prototypes.
- Copy descriptor values into fresh frozen records; do not invoke input `get` traps.
- Use the same safe snapshot path for issuance and live-state revalidation.
- Add adversarial tests for forged subject values through `get` traps.

## Scope and limits

This closes the local object-copying gap only. It does not make a proxy or a caller authoritative. The host must still issue handles only after editorial and verified-navigation authorization, use a cryptographically secure handle factory, obtain live progress from the reader, and route the resolved action through the trusted reader API. The registry remains in-memory and session-local.

Tests use synthetic metadata only. No EPUB text, chapter prose, or Cosmere claims are included. No production recommendation or navigation is enabled.
