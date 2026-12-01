# Run 474 — Completed-cursor boundary regression

## Purpose

Repair the Run 473 regression workflow without changing production behavior. The failed assertion expected the open chapter to be included in the evidence renderer's reading positions.

## Cursor semantics

A cursor positioned at chapter N means chapter N is currently open, not completed. The compatibility projection therefore exposes only chapters completed before N:

- Cursor on chapter 3 -> completed reading position through chapter 2.
- Cursor on chapter 1 -> no completed chapter and an empty reading-position list.

This is the spoiler-safe behavior implemented by the validated cursor facade. The test expectation in Run 473 was incorrect; the runtime was not changed to satisfy the test.

## Changes

- Correct the renderer expectation from chapter 3 to chapter 2 for a cursor currently on chapter 3.
- Parameterize the synthetic cursor fixture's current chapter.
- Add an explicit first-chapter regression: when chapter 1 is open, the recommendation renderer receives no completed reading positions.
- Preserve the abstention behavior when the evidence runtime has no unlocked claim.

## Validation

The dedicated workflow runs the coverage, prioritization, and recommendation-bridge suites, strict TypeScript for the affected contracts, and `git diff --check`.

No result is considered successful until GitHub Actions completes against the final branch head.

## Content and source boundaries

Tests use synthetic cursor snapshots and catalogue/manifest metadata only. No private EPUB, XHTML, passage, extracted chapter text, or copyrighted prose is read, copied, or committed. This run does not add Cosmere facts or populate the production recommendation registry.

## Isolation

- Branch: `feat/hoid-ia-core-run474`
- Base: `feat/hoid-ia-core-run473`
- Started from Run 473 HEAD `a5baea2a6c43602f7d8891f0e60ccb2e70a0078a`
- No merge, auto-merge, or writes to `main` or earlier branches.
