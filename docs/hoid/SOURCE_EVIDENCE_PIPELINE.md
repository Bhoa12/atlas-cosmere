# Hoid IA — Source evidence pipeline

## Status

Design proposal only. This document does not claim that the pipeline is implemented or that private EPUB content is currently accessible.

## Goals

- Answer relative to reader progress within one work and edition.
- Treat spoiler prevention as host authorization, not a prompt instruction.
- Ground explanations and recommendations in attributable, authorized evidence.
- Allow provider replacement without changing policy.
- Abstain when source access, provenance, ordering, or support is uncertain.

## Pipeline

Catalog → Locator → Extractor → Segmenter → Provenance verifier → Candidate retriever → Scope authorizer → Claim/evidence binder → Response renderer → Publication revalidator.

Each stage has a typed contract. Provider adapters may propose candidates, but may not grant authorization or mark claims verified.

### Catalog and locator

A work record uses a stable work ID, edition ID, language, source asset identifier, and manifest version. A reading location is work ID + edition ID + ordered unit ID (chapter/part/section) + optional within-unit anchor. Chapter numbers from different works are never compared.

The catalog may contain bibliographic metadata and verified table-of-contents entries without implying body-text availability. The private source inventory supplied by the user is a catalog input only; passage availability must be checked at runtime.

### Extraction and segmentation

Extract only from source assets actually accessible and authorized. Preserve source locator, edition, unit boundaries, extraction version, and content hash. Never store or publish full copyrighted passages in logs, test fixtures, prompts, or repository artifacts. Prefer short internal spans for retrieval and original evidence-backed summaries for user-facing explanations.

If extraction fails, the affected unit is unavailable; do not infer its contents from title, neighboring chapters, memory, or external summaries.

### Provenance

Every candidate evidence record carries source asset ID and edition ID; manifest and extraction/index versions; unit ID; stable locator; content hash; and an audit trace that does not reproduce protected text.

Provider-supplied labels such as verified, spoiler-safe, or authorized are untrusted. The host recomputes these properties.

### Authorization

Resolve a trusted progress snapshot and policy snapshot. Evidence is eligible only when work and edition match, its locator is ordered in the active manifest, and its unit is at or before the authorized boundary. Unknown, stale, incomparable, or ambiguous locations fail closed.

Cross-work answers require an independent authorization decision for every cited work. Explicit spoiler consent, if supported, must be scoped to named works and must not silently expand saved progress.

### Claim/evidence binding

The response plan is a set of atomic claims. Each factual claim references eligible evidence IDs and passes a support check. Recommendations are labeled as recommendations and explain their authorized basis; speculative inference is not presented as source fact. Claims with missing, unauthorized, or contradictory support are removed or cause abstention according to policy.

### Publication revalidation

Before publishing, re-read progress revision, policy revision, catalog/manifest version, and evidence authorization snapshot. If a relevant revision changed, re-authorize and re-verify; if that cannot complete, discard the draft. The publication boundary must be atomic with the revision check, or use compare-and-swap/lease semantics.

## Provider-neutral ports

- CatalogPort: resolve work, edition, manifest, and ordered units.
- ProgressPort: read progress and monotonic revision.
- SourceAccessPort: report availability and retrieve authorized source material.
- ExtractorPort: produce locator-preserving segments.
- RetrieverPort: return candidate evidence IDs and scores only.
- ProvenancePort: verify source identity and extraction lineage.
- SupportVerifierPort: evaluate claim-to-evidence support.
- PublisherPort: commit only a revalidated response.

Policy and authorization are host-owned services, not provider ports.

## Required invariants

1. No source passage is used unless availability and provenance are verified.
2. No evidence reaches generation before host authorization.
3. No factual claim is published without an authorized evidence dependency.
4. Unknown or mismatched work/edition/unit IDs fail closed.
5. A changed progress or policy revision invalidates the authorization snapshot.
6. No source text is copied into repository docs, fixtures, logs, or telemetry.
7. Abstention must not reveal the protected fact being withheld.

## Test matrix

Use synthetic works and synthetic passages only.

- Same chapter number in two works: no cross-work ordering.
- Boundary unit: allowed only under documented inclusive policy.
- One unit beyond boundary: rejected.
- Unknown unit, stale manifest, or edition mismatch: rejected.
- Multi-work answer with one unauthorized dependency: affected answer blocked.
- Provider falsely marks a candidate authorized: host ignores the flag.
- Source unavailable or extraction corrupt: abstain; no inferred replacement.
- Progress revision changes between retrieval and publication: stale draft never published.
- Unsupported factual claim: removed or causes abstention.
- Recommendation supported only by unauthorized evidence: blocked.
- Malformed records, duplicate IDs, hostile getters, and adapter errors: controlled denial.
- Verify logs and fixtures contain no source passage text.

## Acceptance criteria

Implement only after the repository has a canonical work/edition/unit model, one host-owned authorization path, an atomic publication boundary, and an executable test runner. Each criterion must be demonstrated by tests; documentation alone is not proof of runtime enforcement.
