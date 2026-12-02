# Run 493 — Claim-level spoiler gate

## Scope

Adds a provider-independent, deterministic gate that evaluates each claim's evidence unlock positions against host-supplied reading progress. It returns claim identifiers only; it never returns or transforms narrative text.

## Contract

- Every claim must have at least one evidence item.
- Every evidence item has a stable identifier and an unlock book/chapter.
- A claim is allowed only if **all** its evidence unlock points are reached.
- Chapter comparison is inclusive: progress at chapter N permits an unlock at N.
- A completed work permits all chapter unlocks for that work.
- Missing progress for a referenced work blocks the decision.
- Malformed or duplicate claim, evidence, or progress identifiers fail closed.
- Independent safe claims may remain available when another claim is blocked by its spoiler boundary.

## Trust boundary

The gate is not an evidence verifier and does not establish that an editorial claim is true. Its inputs must be produced by trusted host services: validated editorial evidence and authoritative progress. Provider-supplied unlock positions or progress must never be passed directly.

The gate does not resolve EPUB locators, check edition identity, or replace source-availability and editorial authorization. Those checks must occur upstream and be bound to the same edition/progress snapshot. A production integration must revalidate freshness immediately before rendering.

## Validation

Tests cover inclusive boundary, future unlock rejection, partial safe output, cross-work evidence, completed works, unknown progress, duplicate identifiers, and malformed progress. Execute with:

`npm run test:hoid -- src/hoid/claimSpoilerGate.test.ts`

No private EPUB text or narrative claims are included.
