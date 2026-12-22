# Hoid: atomic publication fence

Status: proposed architecture contract  
Date: 2026-12-22  
Scope: reader progress, spoiler authorization, evidence-backed answer publication

## Problem

A response can become unsafe even when retrieval was authorized initially: the reader may advance, switch work/edition, revoke a source, or the evidence index may change while generation is in flight. A check performed only before retrieval is therefore insufficient.

## Required invariants

1. **Trusted identity**: reader identity is established by the authenticated server boundary. Request payloads and PostgreSQL custom settings are not authentication.
2. **Immutable request snapshot**: every answer attempt captures `readerId`, `workId`, `editionId`, `progressRevision`, `sourcePolicyRevision`, and `evidenceIndexRevision`.
3. **Monotonic progress**: progress updates increment a revision. A revision must never be reused for a different state.
4. **No implicit cross-work access**: evidence is scoped to the exact reader, work, edition, and permitted reading boundary.
5. **Derived-data inheritance**: summaries, chunks, caches, and embeddings inherit the strictest spoiler classification and provenance of every source from which they were derived.
6. **Fail closed**: missing, stale, malformed, conflicting, or unverifiable revisions deny publication.
7. **Atomic final fence**: immediately before publication, re-read/lock the authoritative progress and policy revisions in one transaction. Publish only if every captured revision still matches and every evidence handle remains admissible.
8. **No partial publication**: if the final fence fails, discard the generated answer and its citations; do not stream or cache any portion.
9. **Provider neutrality**: the policy and publication contract must not depend on PostgreSQL, a specific model vendor, vector database, or queue implementation.
10. **Auditability without content leakage**: record opaque IDs, revisions, decision codes, and timestamps; never log EPUB text or generated copyrighted passages.

## State machine

```text
REQUESTED
  -> AUTHENTICATED
  -> SNAPSHOTTED
  -> ADMITTED
  -> RETRIEVED
  -> GENERATED (unpublished buffer)
  -> FINAL_FENCE
       -> PUBLISHED     when all revisions and handles still match
       -> DISCARDED     on any mismatch, revocation, or uncertainty
```

The generated response remains private and non-streaming until `FINAL_FENCE` succeeds.

## Provider-neutral ports

- `ReaderIdentityPort`: returns trusted reader identity.
- `ProgressSnapshotPort`: reads and locks the authoritative progress revision.
- `SourcePolicyPort`: reads the source-admission revision and classifications.
- `EvidenceHandlePort`: validates opaque handles against reader/work/edition scope.
- `PublicationTransactionPort`: provides a serializable or equivalently strong atomic fence.
- `AnswerPublisherPort`: publishes only a validated immutable answer envelope.

Adapters may implement these ports using SQL transactions, optimistic concurrency, or another datastore, but must demonstrate equivalent race guarantees.

## Answer envelope

Required metadata (no source text):

- request ID
- reader ID (internal, never exposed in public logs)
- work and edition IDs
- captured progress, source-policy, and evidence-index revisions
- opaque evidence handle IDs
- spoiler boundary used for admission
- provider/model identifiers for observability
- final decision and reason code

## Required tests before implementation is considered complete

- Progress advances after retrieval but before final publication: discard.
- Work or edition changes during generation: discard.
- Source is quarantined after retrieval: discard.
- Evidence index revision changes during generation: discard.
- One evidence handle is revoked or becomes out-of-scope: discard entire answer.
- Two concurrent requests for the same reader serialize or detect a stale revision.
- Two readers cannot exchange handles, cached answers, or citations.
- Provider timeout or transaction uncertainty: discard; never publish optimistically.
- Streaming is disabled until the final fence passes.
- Cache keys include reader, work, edition, progress revision, policy revision, and evidence revision.

## Explicit non-goals

- This document does not claim that PostgreSQL production deployment exists.
- It does not import, quote, summarize, or embed any private EPUB.
- It does not infer chapter boundaries from book titles.
- It does not make public Cosmere wikis or Q&A material eligible for spoiler-safe retrieval.

## Bibliography boundary

The user-declared private catalogue remains the source catalogue. An EPUB is usable only after its actual structure has been inspected in the authorized runtime. Until then, chapter-level claims and evidence references must be omitted rather than inferred.
