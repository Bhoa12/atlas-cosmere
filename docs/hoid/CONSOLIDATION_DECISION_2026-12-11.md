# Hoid: consolidation decision and verified delivery baseline (2026-12-11)

## Purpose

Stop expanding the number of isolated Hoid proposals until the current safety chain is integrated and exercised as one executable system. This document records a repository-state decision, not a claim that Hoid is production-ready.

## Verified repository state

Repository: `Bhoa12/atlas-cosmere`; default branch: `main`.

The inspected `main/README.md` contains only the repository heading. It does not expose a runnable Hoid application or a canonical Hoid package entry point. The recent Hoid work therefore exists as draft pull requests and branch-local proposals, not as a merged application.

The following current pull requests were inspected:

| PR | Responsibility | Current interpretation |
|---|---|---|
| #590 | Dependency-injected conversation kernel | Candidate orchestration spine |
| #591 | Deep snapshots at adapter boundaries | Required hardening for #590 |
| #592 | Chapter-scoped retrieval | Candidate deterministic retrieval gate |
| #593 | Retrieval authorization receipt | Required hand-off contract after #592 |
| #594 | Bind claims to receipt evidence IDs | Required structural gate after #593 |
| #587 | Provider-neutral model port | Keep as an adapter contract candidate; reconcile before integrating |
| #588 | Snapshot helper | Compare with #591/#590; avoid maintaining duplicate snapshot implementations |
| #589 | Verified repository baseline | Historical audit record, not runtime code |

PRs #590–#594 form the clearest recent vertical sequence, but they are still draft/unmerged. PR #594 is based on #593; #593 is based on #592; #591 is based on #590. They must be reviewed as a dependency chain, not merged independently in arbitrary order.

GitHub Actions for the head commit of PR #594 completed successfully (run ID `48850087975`, conclusion `success`). This confirms only the workflow attached to #594 passed; it is not evidence that the whole chain or application works end to end.

## Consolidation decision

1. **Freeze new standalone gate proposals temporarily.** New work should fix a demonstrated integration defect or close a documented acceptance gap.
2. **Use #590 as the candidate orchestration spine**, subject to review of its actual imports and contracts.
3. **Reconcile #591 with #588 and earlier snapshot proposals.** There must be one canonical snapshot implementation per runtime boundary, not multiple near-identical helpers.
4. **Compose #592 → #593 → #594** in one integration test. The test must prove that a progress revision and exact receipt survive retrieval and claim validation without widening scope.
5. **Keep #587 as a transport adapter boundary**, not as a security authority. Provider output remains untrusted draft material.
6. **Do not treat citation membership as factual support.** #594 proves only that cited IDs occur in a receipt. It does not prove entailment, spoiler absence, source authenticity, or cross-work dependency completeness.
7. **Do not merge the chain until CI and end-to-end acceptance are green on the composed head.** No branch in this sequence is authorized to modify `main` directly.

## Mandatory acceptance gates before any user-facing release

- A trusted source manifest identifies work, edition, chapter order and source revision.
- Reader progress is loaded from authoritative storage, not model input.
- Every retrieval result is scoped independently by work, edition, manifest revision and progress revision.
- Receipts bind the exact retrieval invocation and evidence set; stale or mismatched receipts abstain.
- Every answer claim cites receipt evidence, and a separate evaluator assesses whether that evidence actually supports the claim.
- Cross-work claims require explicit per-work progress scopes and a reviewed dependency record.
- Semantic spoiler review covers paraphrases, implications and indirect revelations; uncertainty means abstention.
- Publication performs an atomic compare-and-publish against the authoritative progress revision.
- Provider adapters cannot publish, change progress, or bypass any gate.
- The composed Node test suite runs on the same candidate branch, with integration tests for mutation, stale progress, missing evidence, cross-work scope and publication failure.

## Private bibliography and rights boundary

The user-supplied catalogue remains metadata-only: the 17 listed works in `cosmere.epub`, plus the five main Roshar novels, `Danzante del Filo` and `Esquirla del amanecer`. Catalogue membership is not proof that EPUB bytes are mounted, parsed, edition-verified or available to a retrieval adapter.

No EPUB text, excerpts or unverified plot summaries belong in this repository. Ingestion must retain only permitted metadata, reading structure, hashes and original summaries supported by accessible source material. If a source passage cannot be read and verified in the execution environment, the system must abstain rather than infer it.

## Immediate next engineering task

Create one integration harness on a branch based on the composed #590–#594 chain. Use synthetic works, chapters, evidence and reader revisions only. Exercise the real exported modules in order, not copied test doubles. Add a single end-to-end test that:
- accepts a claim supported by evidence within the reader's authorized chapter;
- rejects evidence from a later chapter;
- rejects a stale progress revision;
- rejects an evidence ID absent from the exact receipt;
- rejects cross-work evidence without independent authorization; and
- never invokes publication after any failed gate.

Until that harness exists and passes on the composed branch, Hoid remains an architecture prototype rather than a spoiler-safe reader assistant.
