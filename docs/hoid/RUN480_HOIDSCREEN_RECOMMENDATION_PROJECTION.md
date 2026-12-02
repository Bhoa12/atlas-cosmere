# Run 480 — HoidScreen recommendation projection

## Scope

Adds a narrow projection boundary for production investigation recommendation executions. It is not wired into HoidScreen in this slice.

## Guarantees

- Accepts only the process-local branded production execution.
- Cross-checks branded recommendation and rationale results, revision, scope fingerprint, item count, and claim identity.
- Emits only a stable UI key, canonical domain/topic labels, and already-approved editorial text.
- Omits claim/evidence identifiers, raw locators, reviewer data, and navigation actions.
- Marks the view current only when the exact view was emitted locally and the host supplies matching live revision and scope fingerprint.

## Limits

Freshness validation is not authorization. The host must source live revision and scope identity from its authoritative reader state. The Atlas host currently has no dedicated chapter-reader route, so no chapter action is emitted. Production editorial registries remain empty; this projection therefore abstains until reviewed records exist.

No EPUB/XHTML body or protected passage is included.
