# Hoid IA — Evidence trust boundary (Run 96)

## Purpose

Define the minimum trust boundary between retrieval, spoiler policy, answer generation, and publication. This document is a design contract; it does not claim that a runtime implementation or private EPUB ingestion exists.

## Non-negotiable invariants

1. **Progress is scoped** by canonical work ID, edition/manifest revision, and a reader position expressed in that work's own ordered reading units. A chapter number from one work is never comparable to another work's chapter number.
2. **Evidence is untrusted until validated.** Retrieval results, model-produced citations, and user-supplied passage identifiers cannot grant access.
3. **Authorization precedes generation and publication.** The policy service derives the allowed evidence set from the current reader state; the model cannot widen it.
4. **Fail closed.** Missing work identity, unknown edition, unresolved chapter mapping, stale manifest, empty evidence, malformed provenance, or policy errors yield no publishable answer.
5. **Re-check at commit.** The publisher atomically compares the progress and manifest revisions used for authorization with current revisions. A mismatch aborts without exposing candidate text.
6. **Cross-work answers require per-work authorization.** Every cited evidence item must independently pass its work's scope check; the effective answer scope is the intersection, not the union, of permissions.
7. **No unsupported assertions.** Each factual claim must map to validated evidence or be explicitly labeled as general, non-canon explanation. If source text is unavailable, state that limitation rather than infer or fabricate.

## Minimal contracts

- `ReaderPosition`: `workId`, `editionId`, `manifestRevision`, `unitId`, `ordinal`.
- `EvidenceRef`: `workId`, `editionId`, `manifestRevision`, `unitId`, `sourceDigest`, `provenanceStatus`.
- `AuthorizationDecision`: `decisionId`, `candidateDigest`, `progressRevision`, `manifestRevision`, `allowedEvidenceDigests`, `denyReason?`.
- `PublishRequest`: `idempotencyKey`, `candidateDigest`, `decisionId`, expected progress and manifest revisions.
- `PublishResult`: committed, replayed, progress-conflict, policy-denied, or storage-error. Unknown results are denials.

Digests identify material without copying protected text into logs. Do not treat a digest alone as proof of provenance; provenance must be established by a trusted ingestion/registry component.

## Pipeline

1. Resolve the user's requested work(s) to canonical catalog IDs; ask/abstain when ambiguous.
2. Read a consistent progress snapshot and manifest revision.
3. Retrieve only within that scoped catalog; treat returned data as untrusted.
4. Validate provenance and per-work range; discard unauthorized evidence.
5. Generate a candidate constrained to the validated evidence, keeping claims and evidence references structured.
6. Run claim-to-evidence and spoiler checks. Any ungrounded canon claim or detected out-of-scope evidence denies publication.
7. Atomically re-check revisions and commit candidate plus audit metadata using an idempotency key.
8. Return only after commit succeeds. On conflict, discard the candidate and restart from a fresh snapshot; never retry the stale candidate unchanged.

## Required tests

- Same ordinal in different works does not authorize cross-work evidence.
- Chapter/unit mapping is edition-specific; stale manifest is denied.
- Empty, duplicate, malformed, or unverified evidence is denied.
- Multi-work answer fails if any one work's evidence is out of scope.
- Candidate digest mismatch invalidates the decision.
- Progress changes between authorization and commit abort publication.
- Same idempotency key + same request replays; same key + different digest conflicts.
- Retrieval prompt injection cannot alter policy, work scope, or trusted provenance.
- Unavailable source passage produces an explicit limitation, not invented detail.
- Logs contain identifiers/digests and decision reasons, not EPUB passages.

## Source and copyright handling

Use the user's supplied bibliography as catalog metadata only until the corresponding files are actually accessible and inspected. Keep private source files local to the authorized ingestion environment. Store structural metadata and original, evidence-backed summaries; do not commit full EPUB text or extensive copyrighted excerpts. Record source availability explicitly, and never claim to have consulted an inaccessible passage.

## Implementation boundary

Provider adapters may implement retrieval or generation, but must not own canonical progress, spoiler policy, evidence validation, or publication authorization. Those remain provider-neutral core services. The host owns durable transactions and must demonstrate compare-and-commit semantics with integration tests.

## Acceptance

This contract is satisfied only when the runtime enforces these invariants and the required tests pass against the actual persistence adapter. Documentation or mocked tests alone do not establish atomicity or spoiler safety.
