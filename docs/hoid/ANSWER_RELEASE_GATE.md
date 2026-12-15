# Hoid answer release gate (prototype)

Status: isolated executable contract; not wired into the mobile application or a production server.

## Purpose

This module demonstrates a provider-neutral, fail-closed structural release boundary. Model output is treated as an untrusted draft. The model cannot authorize its own evidence or decide spoiler safety.

## Contract

The caller supplies an authoritative progress snapshot (work, exact edition, verified manifest revision, completed chapter ordinal, monotonic progress revision, authenticated reader session), evidence records bound to that exact scope, claims with explicit evidence IDs, an independent semantic reviewer, and a fresh authoritative progress snapshot read immediately before release.

The gate rejects the entire answer if any evidence is future-chapter, cross-work, wrong-edition, wrong-manifest, duplicated or malformed; if a claim cites an unknown evidence ID; if semantic review is absent or inconclusive; or if the progress snapshot changed during generation.

## Provider boundary

The module has no provider SDK, model identifier, API key, network access or vendor-specific type. A future adapter may implement generate(request, { signal }), but its output must be normalized into claims and evidence IDs before this gate.

## Important limitations

- semanticReview is an injected mandatory dependency, not implemented here. A production implementation must independently check entailment and cross-work spoiler dependencies; returning true from a test stub is not a production safety proof.
- Snapshot loading and the final comparison must be backed by authenticated server-side storage or a transaction/CAS operation. Client-supplied progress is not authoritative.
- This module does not parse EPUBs, establish chapter ordering, retrieve narrative text, or publish to a network.
- A structural chapter ordinal check is necessary but insufficient for cross-work chronology.
- No copyrighted EPUB text is stored or committed.

## Run tests

node --test src/hoid/runtime/answerReleaseGate.test.cjs

## Acceptance boundary

This prototype is acceptable only as a pure contract demonstration. It must not be presented as production-ready spoiler protection until authoritative progress, verified manifests, evidence retrieval, independent semantic review, and transactional publication are connected end to end.
