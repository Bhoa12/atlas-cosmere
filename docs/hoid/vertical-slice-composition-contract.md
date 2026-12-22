# Hoid vertical-slice composition contract

Status: design contract; not a claim of production integration.

## Goal

Define one server-owned composition root that connects the existing metadata catalogue,
reader-progress authorization, source admission/quarantine, evidence retrieval, provider-neutral
answer orchestration, semantic claim verification, and atomic publication.

The composition root is the only place allowed to construct trusted ports. HTTP/client payloads
must never supply reader identity, work or edition identity, progress, source scope, evidence IDs,
catalogue revision, spoiler flags, or publication guards.

## Required execution order

1. Authenticate the request and derive an immutable reader subject from the server session.
2. Resolve the requested work and edition against the approved catalogue revision.
3. Load authoritative progress for the exact subject/work/edition tuple.
4. Evaluate chapter/unit and cross-work dependency gates. Unknown dependencies deny access.
5. Resolve source lineage and quarantine policy. A quarantined ancestor quarantines every derivative.
6. Retrieve only evidence IDs authorized for this exact reader, work, edition, and progress revision.
7. Re-read authoritative progress after retrieval; deny if the revision or scope changed.
8. Call the provider-neutral answer orchestrator with opaque authorized evidence handles only.
9. Require every generated claim to cite one or more granted evidence handles; reject missing, extra,
   duplicate, or orphaned evidence references.
10. Run an independent semantic verifier. Structural citation validity is not semantic support.
11. Publish through a transaction that locks/rechecks the exact progress row and catalogue/policy
    revisions, then inserts the answer with an idempotency key. A stale revision must roll back.
12. Return the answer only after commit succeeds.

Any error, timeout, malformed result, unknown source, stale revision, or missing policy decision
must fail closed. No provider call is permitted before steps 1-7 succeed. No answer is released
before step 11 commits.

## Port boundaries

The composition root may depend on interfaces equivalent to:

- `authenticateRequest(request) -> TrustedPrincipal`
- `catalog.resolve(workRef) -> ApprovedWorkEdition`
- `progress.load(principal, workEdition) -> ProgressSnapshot`
- `policy.authorizeDisclosure(context) -> DisclosureGrant | Denial`
- `sources.resolveAuthorizedEvidence(grant, query) -> EvidenceGrant`
- `provider.generate(promptEnvelope, opaqueEvidenceHandles) -> DraftAnswer`
- `claims.verify(draft, evidenceGrant) -> VerifiedAnswer | Rejection`
- `publisher.compareAndPublish(verifiedAnswer, expectedRevisions, idempotencyKey) -> CommitResult`

These are conceptual port contracts. Implementations must be injected by the trusted server composition
root; this document does not add provider SDKs, database clients, EPUB parsing, or network access.

## Mandatory invariants

- Reader identity and progress are server-derived, never prompt-derived.
- Work and edition scope are exact; no implicit edition fallback.
- Chapter progress is monotonic only if the product policy explicitly permits it; imported or reset
  progress must carry a new revision.
- Cross-work dependencies are conjunctive unless a reviewed policy explicitly defines alternatives.
- Unknown dependency edges and unknown source lineage deny disclosure.
- Quarantine propagates transitively to transcripts, mirrors, summaries, embeddings, and other
  derivatives.
- Evidence handles are opaque, short-lived, and bound to subject, work, edition, revision, and policy.
- Provider adapters cannot query the catalogue or source store directly.
- Claims are classified as canon fact, interpretation, or theory; theories must never be rendered as
  confirmed canon.
- The final database compare-and-publish is the release authority, not an earlier in-memory check.

## Required adversarial vertical tests

1. Reader A cannot retrieve or publish using Reader B's progress or evidence handles.
2. A reader at chapter N cannot receive evidence whose first permitted unit is after N.
3. A cross-work answer is denied when any required work frontier is incomplete.
4. An unknown dependency or unknown source ancestor denies retrieval.
5. A quarantined source remains unavailable through paraphrases and embeddings.
6. Progress changes during retrieval or generation; publication rolls back.
7. Catalogue or spoiler-policy revision changes before commit; publication rolls back.
8. Provider output cites an ungranted evidence ID; verification and publication do not run.
9. Provider output omits granted evidence or creates an unsupported claim; publication is denied.
10. Provider timeout, verifier timeout, database serialization failure, or duplicate idempotency key
    never leaks an uncommitted answer.
11. Replaying a committed idempotency key returns the existing result without duplicate publication.
12. A request attempts to supply identity, progress, edition, spoiler override, or evidence IDs; the
    API boundary rejects those fields.

## Bibliography and private-source boundary

The user-declared Cosmere and Roshar titles are catalogue metadata only until the actual EPUB files
are available to a trusted ingestion process and their navigation structures are inspected. An
ingestion report is not proof of source-byte integrity unless its digest is computed from the actual
file by the trusted importer.

Store only bibliographic metadata, navigation/reading-unit structure, provenance, and original
summaries backed by inspected sources. Do not commit EPUB bytes, long passages, copied text, or
embeddings derived from quarantined sources. If a passage is unavailable, the system must report
that it cannot verify the passage rather than inventing chapter-level support.

## Implementation boundary and release gate

This document maps existing proposals into a single runtime contract. It does not assert that the
composition root, EPUB ingestion, provider integration, production PostgreSQL deployment, or full
end-to-end test suite already exists.

The vertical slice is releasable only when an executable integration test composes the real adapters
against a PostgreSQL service, runs the adversarial cases above, and demonstrates that no answer is
returned before the transaction commits.
