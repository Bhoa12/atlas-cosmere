# Hoid IA — atomic release lease

## Purpose

`publishWithLease` is the final host-side boundary between an authorized
candidate and user-visible delivery. It is provider-independent and contains no
book text or source retrieval logic.

## Required store semantics

An `AtomicReleaseStore` implementation MUST perform these checks and the
publication in one transaction / compare-and-swap operation:

1. The reader's current progress revision equals `progressRevision`.
2. The current spoiler-policy revision equals `policyRevision`.
3. The exact evidence set represented by `evidenceSetDigest` remains approved.
4. Only then persist/deliver the answer.

If any check fails, return `stale` or `rejected` without exposing answer text.
A read-then-publish implementation is not conformant: progress may change
between those operations.

## Adversarial acceptance cases

- Progress advances after candidate authorization: no publication.
- Policy revision changes after authorization: no publication.
- Evidence set changes or is revoked: no publication.
- Missing/empty lease fields or unexpected fields: reject before store call.
- Store throws or times out: caller suppresses delivery; never treat as success.
- Matching revisions and approved evidence: publication may proceed.

## Scope and limitations

This module validates lease shape and delegates atomicity to the storage port.
It does not authenticate the revisions, validate evidence provenance, establish
claim support, or classify spoilers. Those checks must occur upstream, and the
store must independently compare the lease against authoritative state.

No EPUB passages are embedded here. The private bibliography is catalog
metadata only; this change does not claim that any passage was retrieved.
