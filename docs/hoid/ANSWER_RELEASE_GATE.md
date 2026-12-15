# Hoid answer release gate (asynchronous contract prototype)

Status: isolated executable contract; not wired into the mobile application, production server, or transactional publisher.

## Purpose

This module demonstrates a provider-neutral, fail-closed structural release boundary. Model output is an untrusted draft. The model cannot authorize its own evidence or decide spoiler safety.

## Contract

The caller supplies an initial progress snapshot, evidence records bound to that exact work/edition/manifest scope, claims with explicit evidence IDs, an independent asynchronous semantic reviewer, and a server-owned `readCurrentProgress` port.

The gate validates the initial snapshot and evidence, awaits semantic review, then invokes `readCurrentProgress` only after review completes. This ordering closes the stale-read window where a caller could fetch progress before a long-running review and pass that old snapshot as if it were fresh.

The gate rejects the entire answer if any evidence is future-chapter, cross-work, wrong-edition, wrong-manifest, duplicated or malformed; if a claim cites an unknown evidence ID; if semantic review is absent, throws, or returns anything other than literal `true`; if the authoritative re-read fails; or if the progress snapshot changed during generation/review.

## Provider and persistence boundaries

The module has no provider SDK, model identifier, API key, network access or vendor-specific type. A future adapter may implement asynchronous generation and review ports, but its output must be normalized into claims and evidence IDs before this gate.

`readCurrentProgress` must resolve the authenticated reader from server-owned session context. The supplied `readerSessionId` is a lookup hint, not proof of identity. Production publication must still perform a transactional compare-and-swap or row-lock check in the same transaction that inserts the answer; this in-memory re-read is not atomic with publication.

## Important limitations

- `semanticReview` is injected, not implemented. Production review must independently assess entailment, indirect spoilers, character/identity revelations, and cross-work chronological dependencies.
- The initial progress snapshot must come from authenticated server-side storage, never the mobile client.
- This module does not parse EPUBs, establish chapter ordering, retrieve narrative text, authenticate sessions, or publish to a network.
- Structural chapter ordinal checks are necessary but insufficient for cross-work chronology.
- No copyrighted EPUB text is stored or committed.

## Run tests

`node --test src/hoid/runtime/answerReleaseGate.test.cjs`

## Acceptance boundary

This remains a prototype. It is not production-ready spoiler protection until authenticated progress, verified manifests, evidence retrieval, independent semantic review, and transactional publication are connected end to end.
