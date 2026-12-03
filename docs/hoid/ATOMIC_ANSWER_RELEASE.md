# Hoid IA: atomic answer release

## Purpose

Define the host-side release boundary for spoiler-sensitive answers. Provider output, retrieval success, and a prior authorization decision are not publication permission.

## Required inputs

- A candidate answer represented as claim IDs, not unstructured provider text.
- For every claim, evidence IDs with canonical work, edition, manifest revision, and section ordinal.
- A trusted progress snapshot keyed by work and edition, with a monotonically increasing revision.
- A policy version and request-scoped cancellation signal.

## Release protocol

1. Parse provider output into a candidate; reject unknown claim or evidence IDs.
2. Resolve every evidence ID against the host-owned evidence ledger. Never accept provider-supplied coordinates as authoritative.
3. Require evidence status `retrieved`, verified provenance, and a claim-support decision from the host.
4. Evaluate every evidence coordinate against the progress snapshot for its own work and edition. Missing, ambiguous, or stale coordinates fail closed.
5. Prepare the complete response from approved claim fragments only. Do not stream unapproved provider text to the user.
6. At commit, compare the progress revision and policy version with the values used during evaluation. If either changed, discard the prepared response and reevaluate.
7. Publish the entire response atomically. No partial answer is visible before commit.

## Cross-work answers

Each claim is checked against all supporting evidence independently. A completed work does not grant permission for another work. If a claim depends on multiple works, all referenced works must pass the reader's configured spoiler policy; otherwise omit the claim or ask the reader to expand their spoiler scope.

## Failure and cancellation

Timeouts, cancellation, ledger errors, missing evidence, unsupported claims, revision conflicts, and serialization errors produce no publication. A retry must reuse the same request scope and must not broaden retrieval coordinates.

## Privacy and observability

Logs may contain request IDs, policy versions, counts, and coarse failure codes. They must not contain EPUB passages, generated answer text, private file paths, or detailed reading progress.

## Acceptance tests

- Progress advances between evaluation and commit: response is discarded.
- Policy version changes before commit: response is discarded.
- One claim references evidence from a later section: whole candidate is withheld.
- Cross-work claim has one unauthorized source: claim is withheld.
- Provider emits extra unbound text: reject candidate.
- Cancellation occurs before commit: nothing is published.
- Commit succeeds: all and only approved claims become visible together.

This document specifies the host boundary; it does not claim that private EPUB passages are currently mounted or retrieved. Catalog metadata alone is not evidence.
