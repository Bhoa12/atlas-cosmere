# Hoid cross-work spoiler release guard

## Status

Design record for the independent Hoid branch. This document does not claim that a runtime guard is implemented or wired into the application.

## Decision

Treat spoiler authorization as a per-work capability, not as a global Cosmere reading level.

A request may use evidence from a work only when that work has an explicit, edition-bound progress authorization. Progress in one series or novel must not silently authorize evidence from another work. A cross-work answer is permitted only when the request explicitly asks for cross-work comparison and every contributing work has its own authorization.

## Required inputs

- Stable work ID and edition ID for each progress record.
- A verified structural locator (chapter/section ordinal) in that edition.
- Explicit user intent for cross-work answers.
- Evidence provenance tying each candidate claim to its exact work, edition, and locator.

Titles, publication order, series membership, shared-universe knowledge, model memory, and catalog presence are not progress evidence.

## Fail-closed rules

1. Missing, ambiguous, stale, or edition-mismatched progress denies the evidence.
2. An unknown locator or unverified ordering denies the evidence.
3. No progress record for a work means no evidence from that work.
4. Cross-work comparison is denied unless explicitly requested and independently authorized per work.
5. If the spoiler classifier or policy decision is unavailable, do not release candidate evidence to the generator.
6. Re-check the progress revision at publication; a changed revision invalidates the answer.

## Acceptance scenarios

- Reader is at chapter N of Work A; evidence from chapter N+1 of A is denied.
- Reader has completed Work A but has no progress for Work B; evidence from B is denied.
- Reader requests a comparison of A and B; only evidence within each work's own authorized boundary is eligible.
- An edition's chapter ordering is unavailable or differs from the progress edition; deny rather than map by chapter number alone.
- Progress changes after retrieval but before publication; discard the answer.
- Catalog metadata says a work exists but its passages are unavailable; abstain and do not imply the passage was consulted.

## Implementation boundary

The policy belongs between evidence retrieval and model generation, with a final revision check at atomic publication. Provider adapters may retrieve or generate, but must not decide authorization. Tests should use synthetic work IDs and locators; do not embed EPUB text or copyrighted passages.

## Follow-up

Implement this decision as a pure policy module with explicit typed inputs/outputs, adversarial tests for missing/ambiguous scopes, and an integration test proving denied evidence never reaches the provider adapter.