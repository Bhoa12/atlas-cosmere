# Hoid secure answer pipeline composition

## Status and purpose

This document defines the application-level composition order for the independent Hoid security primitives. It is an integration contract, not evidence that the full runtime path is implemented. Referenced pull requests remain separate and unmerged; their code is not imported by this documentation-only branch.

The pipeline is provider-neutral. LLM providers may draft candidate explanations, but they never own reader identity, progress, source eligibility, quarantine decisions, evidence verification, or publication.

## Authoritative inputs

Only trusted server-side components may provide:
- authenticated subject identity;
- canonical work ID and immutable edition ID resolved by the catalogue;
- completed structural-unit boundary and progress revision;
- publication state and source metadata;
- quarantine registry and source-lineage graph;
- evidence records and semantic-review results.

Never accept these values, allow/deny decisions, citation locators, or spoiler overrides from a mobile payload or model output.

## Required order

1. **Authenticate and resolve scope.** Authenticate the reader, resolve the requested work against the approved catalogue, and select an actually imported immutable edition. A declared-but-not-imported work cannot be retrieved.
2. **Load trusted reading boundary.** Load a server-owned snapshot scoped to subject/work/edition. Treat only fully completed structural units as authorized. Reject unknown or ambiguous edition mappings.
3. **Validate source lineage and quarantine.** Resolve every candidate source's complete ancestor chain. Unknown ancestors, cycles, pending review, quarantined sources, and quarantined ancestors deny eligibility. Apply current work/global quarantine before retrieval.
4. **Apply reader-specific source access.** Require exact work and edition matching for work-scoped sources and enforce the completed-unit boundary. Cross-work sources require explicit policy permission; community and stream sources are not global canon.
5. **Retrieve only eligible evidence.** The retrieval adapter receives the server-generated allowlist of source IDs and exact edition/unit constraints. It must not broaden the query after a denial. Cache keys must match the complete HMAC v2 scope: schema version, pipeline version, subject, work, immutable edition, progress revision, quarantine-registry version, source-registry version, authorization-policy version, and evidence-snapshot version. Recompute the key from the latest trusted server snapshot; never accept a client/model key. A cache hit is only a candidate and must pass fresh source authorization, evidence integrity, semantic support, quarantine, progress-freshness, and payload-integrity checks before the same final release revalidation and atomic publication stages. Quarantine, source-registry, authorization-policy, evidence-snapshot, or progress changes invalidate affected cache entries and derivatives.
6. **Validate evidence integrity before generation.** Reject malformed, unverified, out-of-bound, quarantined, cross-edition, orphaned, or duplicate evidence. At this stage there are no generated claims yet: validate evidence records and provenance metadata only. Do not pretend to verify claim entailment before candidate claims exist.
7. **Draft an untrusted candidate.** Give the provider only authorized evidence and a structured response contract. Provider output is untrusted. It cannot add trusted sources, change locators, set spoiler classifications, or mark evidence as verified.
8. **Parse claims and bind citations.** Parse the candidate into atomic factual claims. Require each factual claim to reference one or more evidence IDs from the pre-authorized set; reject unknown, duplicate, unused, or provider-invented evidence references. Claim/evidence links are still untrusted until checked by the next stage.
9. **Review semantic support.** Independently assess whether each claim is entailed by its cited evidence, whether evidence conflicts, and whether the answer introduces unsupported inference. Provenance validity is not semantic entailment. If support is insufficient, revise using the same authorized evidence or abstain. A second provider may assist, but its verdict is also untrusted and must be bounded by a deterministic policy adapter.
10. **Revalidate immediately before release.** Reload the trusted reading boundary and relevant quarantine/policy versions. Require the same subject, work, edition, progress revision, completed-unit boundary, and still-active source authorization as the pre-generation snapshot. Any change invalidates the candidate answer.
11. **Publish atomically.** In one database transaction, lock or compare-and-swap the exact subject/work/edition progress row, recheck the expected revision and authorization, and persist the answer with an idempotency key. Require the expected row count. Roll back on mismatch, revocation, duplicate-key conflict, RLS failure, or any uncertainty.

## Failure semantics

All gates fail closed. A denied source is not an invitation to retry through another retriever, web search, cache, model memory, or alternate provider. If progress changes during generation or review, discard the candidate and restart from a fresh trusted snapshot. If quarantine changes, discard affected evidence and rebuild the candidate. If semantic review cannot establish support, abstain and explain the limitation without revealing blocked facts.

## Provider port boundary

Provider adapters expose candidate-generation operations only. They receive a bounded prompt/evidence package and return untrusted structured candidate claims. They do not receive database credentials or policy registry write access and cannot call publication directly. Core policy modules must not import provider SDKs, HTTP frameworks, EPUB parsers, or database clients.

## Traceability and audit

Persist a redacted audit record containing pipeline version, policy/registry versions, subject/work/edition identifiers, progress revision, source IDs and lineage IDs, evidence IDs, claim-to-evidence links, semantic-review outcome, provider adapter identifier, final release decision, and publication idempotency key. Do not persist copyrighted passages or full EPUB text in audit logs. Apply retention and access controls to reader-linked metadata.

## Current PR mapping

| Stage | Existing proposal | What it provides | Still required |
|---|---|---|---|
| Catalogue and EPUB structure | #772, #773, #774 | Declared catalogue, metadata-only structure import, redacted report conformance | Actual private EPUB access, import, edition IDs and verified unit map |
| Reading boundary and progress | #781, #783 | Edition-scoped snapshot and monotonic transition contract | Authenticated storage integration and atomic progress writer |
| Lineage quarantine | #768, #771 | Transitive source quarantine and event metadata | Protected registry service, review workflow and cache invalidation |
| Source eligibility | #779, #782 | Fail-closed reader/work/edition source policy | Apply policy to every retrieval, cache and fallback path |
| Evidence integrity before generation | #766 | Evidence integrity and source-bound checks | Runtime orchestration over every retrieved candidate |
| Candidate generation and claim binding | #785 | Claim-to-evidence provenance contract | Parse provider output into atomic claims and bind only authorized evidence IDs |
| Semantic support | #767 | Provider-neutral semantic support gate | Run after candidate generation and claim binding; adversarial entailment/contradiction tests |
| Release and persistence | #775, #776, #777, #778, #784 | Release revalidation, PostgreSQL adapter, RLS work and race test | Production grants/RLS verification, deterministic lock-state assertion and full vertical integration |

## Explicit non-claims

This document does not claim that the PRs are merged, that a production deployment exists, that the private EPUBs have been imported, or that semantic verification is already complete. The user's 24 declared works remain a bibliography catalogue only until the actual EPUB files are available and inspected. No copyrighted narrative text is included.
