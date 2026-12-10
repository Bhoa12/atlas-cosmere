# Hoid reference vertical slice

This branch adds a small executable composition boundary, not a claim that private
EPUBs have been ingested or that a semantic spoiler classifier is already proven.

## Contract

`answerWithSafety(input, adapters)` coordinates seven injected operations:
progress read, evidence retrieval, evidence authorization, generation, independent
review, progress revalidation, and publication. Provider SDKs and storage engines
remain outside this module.

The coordinator fails closed when an adapter is missing, throws, returns malformed
data, returns no evidence, authorizes evidence not present in the retrieval result,
or does not explicitly approve completeness, spoiler safety, and claim support.
It re-reads the exact work/edition progress before invoking publication and rejects
a changed revision or completion boundary.

## Adapter obligations

- `readProgress(workId, editionId)`: return a trusted snapshot with workId,
  editionId, monotonic revision, and completedThrough.
- `retrieveEvidence(scope)`: use only the supplied work, edition, and progress
  boundary; return provenance-bearing evidence objects.
- `authorizeEvidence(evidence, snapshot)`: apply the canonical edition/localizer
  and cross-work scope policies. Return only object references from its input.
- `generateAnswer(context)`: use any provider; return an answer and claim records.
- `reviewAnswer(candidate)`: independent review; all four positive booleans are
  mandatory. An LLM's self-attestation is not an independent review.
- `publishAnswer(payload)`: publish only after revalidation. Production adapters
  should implement a transaction or compare-and-swap at the actual release boundary;
  this in-process check alone cannot eliminate a race after the final read.
  
## Verification

Run with Node's built-in test runner:

```sh
node --test src/hoid/integration/answerWithSafety.test.cjs
```

Tests use synthetic data only. They do not read, copy, or upload copyrighted books.

## Explicit non-goals

This is not yet wired into Expo, not a durable progress store, not an EPUB parser,
not a semantic spoiler detector, and not a production atomic publication system.
Those adapters and their conformance tests must be implemented before release.
