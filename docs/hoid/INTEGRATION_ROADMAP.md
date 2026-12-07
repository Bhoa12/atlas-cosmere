# Hoid gate integration roadmap

## Purpose

The Hoid security work is currently split across small, stacked pull requests. This document defines an integration order and exit criteria so that individually correct helpers are not mistaken for an end-to-end spoiler guarantee.

## Required execution order

1. **Resolve invocation context**: bind request ID, reader identity, per-work progress revision, edition, and manifest revision into one immutable invocation snapshot.
2. **Verify source availability and provenance**: catalog membership is not proof that a source or passage is accessible. Reject unverifiable or unavailable sources.
3. **Retrieve bounded evidence**: return opaque evidence IDs and locators with exact source/work/edition/manifest identity. Treat retrieved text as untrusted data.
4. **Authorize reading scope**: apply same-work progress boundaries; apply cross-work grants only when explicit, reviewed, versioned, and scoped to the exact works and editions.
5. **Validate claim bundle**: every claim must reference existing evidence; enforce work scope and exact evidence/progress revisions. These structural checks do not prove entailment.
6. **Assess semantic support**: use a separately configured verifier with no tools and strict separation of trusted instructions from untrusted passage data. Bind assessments to the exact claim/evidence versions.
7. **Build response envelope**: include only supported claims and user-appropriate explanations/recommendations; preserve abstention when evidence is insufficient.
8. **Compare-and-publish atomically**: publish only if request identity, cancellation state, progress revision, source manifest revision, and authorization snapshot are still current. A non-atomic check followed by publish is insufficient.

## Integration exit criteria

- One orchestrator calls gates in the order above; no caller can skip a required gate by invoking a lower-level helper directly.
- Any exception, malformed/sparse collection, missing authorization, stale revision, or unsupported claim yields a non-publication result.
- Evidence identifiers are opaque and immutable; no passage text is copied into logs, PR descriptions, or telemetry.
- Tests cover the full denial matrix and race cases, including progress changes during retrieval, generation, verification, and immediately before release.
- Adapter contract tests run against each configured provider; core policy tests run without provider SDKs.
- CI executes focused tests and the complete Hoid suite. PR descriptions distinguish authored tests from executed tests.
- A verified edition-specific structural map is required before chapter/section boundaries can authorize evidence. Unknown or ambiguous positions are denied.
- Cross-work comparisons remain unavailable unless a reviewed policy explicitly grants the necessary scope.

## Current known gaps

- The open PR stack contains structural helpers and contracts, but the latest claim/work-scope PR does not establish a single integrated release path.
- Structural claim/evidence linkage is not semantic entailment.
- A version comparison is not race-safe unless coupled atomically to the actual publication operation.
- Catalog entries supplied by the user are bibliographic metadata, not proof that EPUB bytes or a specific passage are accessible.
- The five Roshar main-novel titles and edition-specific unit maps must remain unresolved until verified from source metadata.

## Safe completion policy

When any required source, edition map, progress value, authorization, or semantic assessment is unavailable, Hoid should state the limitation and either ask for a narrower spoiler-safe question (when interactive) or abstain. It must not fill gaps from model memory while implying that a private source was consulted.
