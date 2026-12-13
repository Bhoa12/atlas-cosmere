# ADR: consolidate before adding more Hoid modules

- Status: Accepted for the development process
- Date: 2026-12-13
- Scope: repository workflow; no runtime behavior changed

## Context

Hoid has accumulated a large number of open draft pull requests. Recent proposals overlap across authentication, progress, evidence authorization, reading context, spoiler validation and answer orchestration. Some are stacked on earlier PR heads. Continuing to add isolated modules increases integration cost and makes it difficult to identify the canonical contract.

## Decision

Pause new feature-module PRs. The next implementation effort must be a consolidation branch based on current `main`, after an explicit inventory of PR diffs and CI results. Port only the minimal compatible implementation for each capability. Existing PRs and branches remain untouched unless a separate, reviewed disposition is explicitly made.

## Consequences

Positive:
- One canonical contract per trust boundary.
- Fewer duplicate workflows and conflicting module formats.
- Integration testing can exercise real interactions instead of isolated mocks.
- Easier review of what is and is not production-ready.

Costs:
- Short-term feature throughput decreases.
- Some existing draft work may remain unmerged or be superseded.
- The consolidation branch requires careful provenance and regression review.

## Rejected alternatives

- Continue creating one PR per narrow refinement: rejected because the current proposal backlog already contains overlapping variants.
- Merge all draft PRs in creation order: rejected because stacked bases, duplicate contracts and CI differences make that unsafe.
- Treat successful unit tests as production readiness: rejected because database transactions, trusted source ingestion, semantic spoiler detection and host publication are not proven by isolated mocks.

## Safety

No existing PR is merged, closed, retargeted, rebased or edited by this decision. The default branch is not changed. Private EPUB bytes and extracted prose are out of scope.
