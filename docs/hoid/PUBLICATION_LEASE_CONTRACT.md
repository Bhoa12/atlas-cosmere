# Hoid IA: publication lease contract

## Purpose

This contract closes the time-of-check/time-of-use gap between spoiler authorization and rendering. It is provider-neutral and does not claim that a source was retrieved or that an assertion is true.

## Trust boundary

Only the application host may create a publication lease. The model, provider adapter, generated text, and client UI cannot mint or extend one. A lease binds:
- a request identifier and response digest;
- the reader-progress revision for every relevant work;
- canonical manifest/edition revisions;
- spoiler-policy revision;
- the set of approved claim and evidence identifiers;
- an expiry and one-time publication nonce.

The digest covers the exact payload to publish. Any edit, regeneration, truncation, reordering that changes the payload, or substitution of evidence requires a new authorization.

## Required host operation

Expose one atomic operation, conceptually:

`publishIfCurrent(lease, payload) -> published | stale | denied`

Within one serialization boundary, the host must:
1. authenticate the lease as host-issued and unused;
2. verify payload digest and request binding;
3. compare all progress, manifest, edition, and policy revisions against current authoritative state;
4. verify lease expiry and consume its nonce;
5. enqueue the exact payload for the visible renderer only if every check succeeds.

The compare-and-publish must be a single transaction/critical section (or equivalent compare-and-swap against a versioned state). A separate "check then render" sequence is explicitly non-conforming. A stale/denied result must not expose any payload bytes to UI, accessibility tree, notifications, logs, or streaming buffers.

## Reader advancement semantics

Define the linearization point: whichever operation (progress update or publication) commits first determines the outcome. If progress advancement commits first, publication is stale. If publication commits first, the answer was valid at publication time; subsequent progress does not retroactively invalidate already displayed content.

For strict revocation of already visible content, the product needs a separate retract/clear policy; atomic publication alone cannot erase what a person has already seen.

## Streaming

Do not stream factual tokens directly to user-visible surfaces. Buffer privately, assemble the final payload, authorize its exact digest, then publish. Any incremental release requires a separate lease per chunk and must preserve claim-level evidence and ordering; default is disabled.

## Failure behavior

- `stale`: discard payload and restart from a fresh snapshot; cap retries to avoid loops.
- `denied`, malformed lease, digest mismatch, expired lease, host error: fail closed; show only a non-factual safe fallback.
- Missing progress for any work materially used: deny factual publication for that claim.
- Unavailable or unchecked source: cannot count as supporting evidence.

## Acceptance tests

1. Progress update wins serialization race: publication returns stale and emits zero visible bytes.
2. Publication wins race: exact digest is published once; later progress does not rewrite history.
3. Two concurrent attempts with one nonce: at most one publishes.
4. Payload byte/digest mutation: denied.
5. Manifest, edition, or policy revision changes: stale.
6. Lease expiry or request mismatch: denied.
7. Host exception: no visible payload.
8. Diagnostics contain identifiers/status only, never EPUB passage text or generated factual payload.

## Integration sequence

Implement this contract in the host, then adapt the evidence transaction to request a lease and call the atomic operation. Keep provider interfaces limited to generation; provider output is untrusted until claim/evidence binding and spoiler checks complete. Add contract tests against a deterministic in-memory host before wiring UI.

## Source and copyright constraints

The private EPUB bibliography is a catalog only. Retrieval must report explicit access status and canonical locators. Store only permitted metadata and original supported summaries; do not copy or upload full protected passages. Never infer passage contents from a title or index.
