# Run 505 — Evidence provenance and source-access contract

## Purpose

Define the boundary between spoiler authorization and editorial/source verification. A canonical reading coordinate says where a reader has progressed; it does not prove that a passage was retrieved, that a claim is supported, or that a private source is available.

## Evidence record

The runtime may carry a compact evidence record with these fields:

- `evidenceId`: stable opaque identifier.
- `sourceId`: catalog identifier for a work/source, never a filesystem path.
- `editionId` and `editionRevision`: exact edition identity.
- `locator`: canonical section identifier from the verified reading manifest.
- `accessStatus`: `retrieved`, `unavailable`, or `not-checked`.
- `supportType`: `direct-support`, `context-only`, or `contradiction`.
- `claimIds`: identifiers of original, atomic claims this evidence supports or challenges.
- `digest`: optional integrity digest over normalized metadata, not a substitute for source access.

Do not store copied book prose, long quotations, EPUB payloads, or extracted passages in this record. Any summary must be original, concise, and separately traceable to evidence that was actually accessible.

## Required invariants

1. **Access is explicit.** A catalog entry or known title is not proof of passage availability. Only a successful retrieval by a trusted source adapter may set `accessStatus: retrieved`.
2. **No fabricated provenance.** The model may propose claim/evidence associations, but cannot mint trusted evidence IDs, source revisions, locators, retrieval status, or digests.
3. **Edition-scoped locators.** Evidence locators must resolve against the exact edition and manifest revision. Unknown or mismatched locators are unusable.
4. **Spoiler and support are separate gates.** First establish that evidence is accessible and supports the claim; independently apply the canonical spoiler gate. Both must pass before presentation.
5. **Unavailable means abstain.** `unavailable` and `not-checked` evidence cannot substantiate factual claims. The response must say the passage could not be verified, or answer only from other eligible evidence.
6. **Atomic claims.** Split explanations into independently assessable claims. A claim depending on multiple sources requires every material dependency to be checked for support and spoiler eligibility.
7. **No source text in logs.** Diagnostics may include opaque IDs, status codes, edition/locator metadata, and hashes; never book text or user-uploaded EPUB contents.
8. **Fail closed.** Missing provenance, malformed records, adapter errors, stale revisions, or conflicting evidence must prevent the affected claim from being presented as verified.

## Decision flow

`catalog -> trusted retrieval -> provenance validation -> claim support assessment -> canonical spoiler gate -> response assembly -> final recheck`

The final recheck must use the same immutable progress/manifest snapshot as authorization, or invalidate and recompute the decision if any relevant revision changed.

## Provider independence

Define a source-adapter port that accepts a source/edition/locator request and returns a typed retrieval result. Keep provider-specific SDKs, storage paths, EPUB parsing, and network errors behind adapters. The core contract uses only the statuses above and opaque identifiers.

## Test matrix (synthetic fixtures only)

- Catalogued source with no retrieval: cannot support a claim.
- Retrieval reports unavailable/not-checked: abstain.
- Retrieved evidence with mismatched edition or manifest: reject.
- Model-supplied fabricated evidence ID or retrieval status: reject.
- Supported evidence after reader progress: spoiler gate blocks.
- Supported evidence within progress: eligible only after both gates pass.
- Multi-source claim with one unavailable dependency: block that claim.
- Adapter exception or stale snapshot: fail closed and recheck.
- Diagnostics contain metadata only, never source text.

## Scope and status

This document is a design contract, not an implementation or proof that private EPUB passages are available. The supplied Cosmere and Roshar bibliography is a catalog only. Tests and runtime integration are future work.
