# Hoid policy pipeline composition

This module defines an orchestration boundary, not a production deployment.

## Ordered stages

1. Resolve the authenticated reader session into server-owned work, edition, progress, catalogue and policy snapshots.
2. Require the resolved retrieval-plan mode to equal the explicit request mode. For `in_book`, bind the resolved work and edition to the requested work and edition before any retrieval call.
3. Authorize the complete retrieval plan. The adapter must compose answer-mode allowlists, source-admission lineage, exact-edition reading frontiers, evidence-channel classification and cross-work plan checks.
4. Call an injected generation provider with opaque evidence handles only. Provider selection is deployment configuration, never client-controlled.
5. Verify every proposed claim against authorized handles and preserve narrator attribution.
6. Publish through a durable compare-and-commit transaction. The persistence adapter must re-read reader progress, edition, catalogue, source-policy and evidence-index revisions inside the same transaction that makes the answer visible.

## Security invariants

- Unknown answer modes, mode confusion, or a work/edition mismatch stop before retrieval.
- Any denial, malformed adapter response or dependency exception stops the pipeline.
- Generation is never called after retrieval denial; publication is never called after verification denial.
- Candidate answer text is not returned from this orchestration API.
- The publisher must not stream or expose candidate text before durable commit.
- Adapters must validate exact work and edition scope and revalidate all revision tokens transactionally. An in-memory preflight is not a substitute for database isolation.
- External Cosmere context must remain separately labelled and must never silently substitute for chapter evidence.
- Public Q&A records in the source-watch registry are identifier-only and quarantined; their derivatives inherit quarantine.
- This module does not implement authentication, semantic spoiler detection, EPUB ingestion, PostgreSQL RLS, or a real provider.

## Test

Run `node --test packages/hoid-core/policy-pipeline.test.mjs` with Node.js 22 or later. Tests use synthetic metadata and a fake provider only. The focused GitHub Actions workflow runs this suite for relevant pull-request and branch pushes.
