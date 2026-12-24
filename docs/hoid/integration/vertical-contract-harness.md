# Hoid vertical integration contract harness

## Purpose

This harness makes cross-PR contract drift executable without pretending that
unmerged pull requests are runtime dependencies. It compares field names and
coarse field types only. It does not import, copy, or execute code from another
branch, and it is not an adapter or an end-to-end pipeline.

## Audited snapshots

The fixtures below describe the reviewed contracts at these exact heads:

- Orchestrator PR #829: `8872e0938516a846e3aa615d1df78d1f9dc2bd27`
- Reading policy PR #840: `bd52d78544688cf7fa8187571b229723eb2a0c71`
- Atomic publisher PR #817: `cc5378bdaf5a79d7232ae243a02601232f07381b`
- Claim contract PR #845: `034fb64a329a54770e89424b771aa99816389f61`
- Publication fence PR #847: `34071a502782f176ab36f6eba7b3d4f86b82f480`
- Canonical publication command PR #849: `cb8a24c6e32f7c3f3b1411e776e67c0f4ad17bbd`
- Generation port PR #850: `f726aff2ba351eaed61c7f24ff8cc81116209f09`

All listed PRs are separate, open proposals based on `main`; none is treated
as merged or available in this branch.

## Findings encoded by the harness

1. PR #829 invokes generation with `question/intent/scope/evidenceHandles`,
   while PR #850 exposes `generateCandidate({ port, request })`. The
   invocation envelopes do not match.
2. PR #829 expects `candidate/providerId`, while PR #850 returns
   `text/finishReason/usage`. A deliberate adapter is still required.
3. PR #829 expects retrieval authorization to return
   `allowed/evidenceHandles/policyRevision`. PR #840 returns
   `allowed/reason/policyVersion`; it does not mint evidence handles or the
   required revision token.
4. PR #849 emits a nested canonical command (`scope/expected/evidenceGrantId/
   answer-object`). PR #817 expects a flattened request with older revision
   names and a string answer. It also lacks the fence's manifest, chapter,
   authorization, source-catalogue and exact evidence-set dimensions.

The tests assert that these seams are blocked, not that they are integrated.
The harness reports field-shape incompatibility; it cannot establish semantic
equivalence, evidence entailment, authentication, or transaction isolation.

## Required next integration work

- Define one canonical generation request/result mapping and test it against
  the actual provider port.
- Make retrieval authorization issue opaque, server-controlled evidence
  handles plus a revision-bound grant; do not derive them from model output.
- Replace the older publisher request with the canonical publication command,
  or provide an explicit, lossless adapter that preserves every fence field.
- Revalidate the reading fence, source catalogue, authorization revision,
  evidence-set digest, and grant validity inside the same durable transaction
  that inserts the answer.
- Add database-backed race tests before claiming atomic publication.

## Run

```sh
node --test packages/hoid-core/integration-contract-harness.test.mjs
```

All fixtures are synthetic contract metadata. No EPUB bytes, passages,
summaries, embeddings, provider credentials, or external Q&A content are used.
