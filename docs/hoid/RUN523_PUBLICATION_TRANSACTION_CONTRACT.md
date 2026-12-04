# Hoid IA Run 523 — publication transaction contract

## Purpose

Define the host boundary required to publish an answer only while its reading-progress and spoiler authorization remain current. This is a contract, not an implementation of storage or a claim of atomicity.

## Inputs

The host supplies:
- an immutable candidate identifier and opaque answer payload;
- the exact work/edition/manifest scope used for evaluation;
- the progress revision observed during evaluation;
- evidence identifiers and provenance receipts (never raw EPUB text in this transaction);
- a policy decision bound to those exact inputs.

The policy evaluator remains provider-neutral and has no publication side effects.

## Required host operation

Expose one compare-and-publish operation that, in a single durable transaction:

1. Reads the current progress revision and relevant authorization/manifest revisions.
2. Rejects if any revision differs from the evaluated snapshot.
3. Confirms the decision is bound to the candidate, scope, and evidence set.
4. Writes the answer and its audit metadata together, or writes nothing.

A read followed by a separate write is not sufficient. If the backing store cannot provide this guarantee, the host must abstain rather than publish.

## Outcomes

Use a closed result union:
- `published`: the answer and audit record committed together;
- `stale-snapshot`: progress, manifest, or authorization changed;
- `denied`: decision missing, negative, or bound to different inputs;
- `unavailable`: transaction could not be completed or its outcome is uncertain.

Do not retry an uncertain commit by blindly publishing again. Use an idempotency key derived by the host and query transaction status before retrying.

## Invariants

- Empty evidence sets and unknown provenance never publish.
- Cross-work candidates require authorization for every cited work.
- A policy permit is not editorial approval.
- Candidate text and provider output are untrusted; they cannot alter scope, progress, or decision fields.
- Audit records contain identifiers, revisions, and digests, not copied protected passages.
- Fail closed on malformed input, cancellation, timeout, or storage errors.

## Required synthetic acceptance tests

1. Matching revisions commit answer and audit record together.
2. Progress revision changes between evaluation and transaction: no write.
3. Manifest or authorization revision changes: no write.
4. Decision bound to another candidate or evidence set: no write.
5. Empty evidence or missing provenance: no write.
6. Cross-work candidate with one unauthorized work: no write.
7. Transaction failure before commit: no partial record.
8. Commit outcome unknown: return `unavailable`; idempotent reconciliation prevents duplicate publication.
9. Malformed or hostile candidate metadata: controlled denial.
10. Deterministic same-snapshot evaluation yields the same decision.

## Non-goals and current status

This document does not implement a database adapter, cryptographic receipt verification, or a production publication path. The acceptance cases are specifications, not executed tests. No private EPUB is read; the supplied bibliography remains metadata only.
