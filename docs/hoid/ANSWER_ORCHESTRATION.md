# Hoid answer orchestration

This module composes injected ports into one fail-closed answer flow. It has no
provider SDK, database driver, network client, or EPUB dependency.

## Order of operations

1. Read authenticated reader progress for one work and edition.
2. Retrieve evidence bounded by the progress unit and manifest.
3. Authorize the complete evidence set.
4. Generate a draft through an injected provider adapter.
5. Validate every claim against the authorized evidence.
6. Assess semantic spoiler risk.
7. Re-read progress and compare revision, manifest, and completed unit.
8. Publish through a repository operation that must atomically enforce the
   expected revision.

Any missing, malformed, rejected, or throwing dependency causes abstention.
Generated text is never returned unless publication reports `published`.

## Port contracts

- `readProgress({readerId, workId, editionId})` returns the matching identity,
  `completedUnit` (non-negative safe integer), `revision` (non-negative safe
  integer), and non-empty `manifestHash`.
- `retrieveEvidence` returns a non-empty array of uniquely identified evidence.
- `authorizeEvidence` returns `{allowed:true, evidenceIds:[...]}` covering the
  entire retrieved set.
- `generate` returns `{text, claims}`; provider output is untrusted.
- `validateClaims` returns `{valid:true}` only when every claim is supported.
- `assessSpoilers` returns `{safe:true}` only when the complete answer is safe.
- `publishAtomically` must perform a compare-and-swap against
  `expectedRevision` and `manifestHash` in the same transaction that stores
  the answer. The orchestrator's second read is an early stale-draft check, not
  a replacement for this database-level atomic condition.

## Important limits

This is an orchestration boundary, not a semantic verifier. The injected claim
validator and spoiler assessor must be independently implemented and tested.
Evidence must carry provenance and chapter/unit bounds before reaching this
module. The module currently models a single work/edition per answer; cross-work
answers require an explicit multi-work authorization design rather than silently
combining permissions. The numeric reading unit is an internal ordered unit,
not an assertion that all EPUB editions share chapter numbering.

Run tests with:

```sh
node --test src/hoid/server/answerOrchestrator.test.cjs
```


## Evidence-set and claim-binding hardening

Before generation, the authorization receipt must describe an exact one-to-one set of
retrieved evidence identifiers: duplicates, omissions, substitutions and extra IDs
cause abstention. After claim validation, the validator must return
`validatedClaims`; only those canonicalized records are passed to spoiler
assessment and atomic publication. A boolean `valid` without canonical claims is
insufficient. This prevents a provider's raw claim objects from bypassing the
validator's normalized output.

Focused regressions are included in
`src/hoid/server/answerOrchestrator.test.cjs`.
