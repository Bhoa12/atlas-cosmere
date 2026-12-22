# Admitted evidence handle retrieval

## Purpose

This module connects source admission to evidence selection without exposing source text. It is a provider-neutral, metadata-only boundary that returns opaque evidence identifiers after the existing source-admission policy authorizes every required source.

## Contract

`resolveAdmittedEvidenceHandles(request)` accepts a strict request envelope containing:

- `requiredSourceIds`: complete source set derived by the trusted server-side query planner.
- `requestedSourceIds`: source set selected for this retrieval operation; it must exactly equal the required set.
- `registry`: trusted native Map of source IDs to source-provenance records.
- `evidenceIndex`: trusted native Map of source IDs to opaque evidence-handle arrays.
- `grant`: server-derived reader/work/exact-edition/progress/policy grant.
- `currentPolicyVersion`: current policy revision.

The adapter calls `authorizeSourceForEvidence` for every required source, which validates its complete lineage, edition, work, spoiler state, policy revision and reading boundary. Only after every source passes are opaque evidence IDs returned.

## Fail-closed cases

- malformed or accessor-backed request records;
- non-native or incompatible Map instances;
- missing or incomplete required source sets;
- quarantined, unapproved, stale, cross-work or metadata-only source lineage;
- work, edition, policy or progress mismatch;
- missing, malformed or duplicate evidence handles.

A denial returns no partial evidence ID list.

## Security boundary

The module never reads source text and does not invoke an LLM. It does not claim that EPUBs have been imported or that evidence handles resolve to verified chapter content. The query planner, registry, evidence index and grant must be constructed from trusted server state. JavaScript reflection is defense in depth, not a sandbox for arbitrary Proxies.

## Integration point

The server authorization port can call this adapter and pass only the returned opaque IDs to the existing answer-disclosure orchestrator. A production evidence repository must separately resolve those IDs under the same authorization guard and must not expose raw passages to the provider unless the product's disclosure policy explicitly permits it.

## Tests

Run:

`node --test packages/hoid-core/admitted-evidence-handle-retrieval.test.mjs packages/hoid-core/source-admission-policy.test.mjs`

The tests use synthetic IDs and metadata only.
