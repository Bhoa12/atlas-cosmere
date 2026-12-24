# Policy pipeline to PostgreSQL publication gap

## Audited snapshots

This harness compares two exact, separate pull-request snapshots:

- Policy orchestrator PR #829, head `8872e0938516a846e3aa615d1df78d1f9dc2bd27`.
- PostgreSQL publication port PR #776, head `81f912420501e18f1f12952bba7b6881b17bfd71`.

Neither branch is imported or executed here. The harness contains only synthetic contract metadata.

## Confirmed interface mismatch

PR #829 calls its publisher with one object:

- `candidate`
- `scope`
- `snapshot`
- `policyRevision`
- `claimSetRevision`

It expects a result containing `committed` and `publicationId`.

PR #776 instead exports `createPostgresAnswerPublicationPort({ pool, subjectId, workId, editionId })`, which returns a port exposing `run(work)`. The callback receives a transaction object exposing, in order:

1. `readAuthorizationSnapshot()`
2. `insertPublishedAnswer(row)`

The row requires `idempotencyKey`, `workId`, `editionId`, `progressRevision`, and `answer`. The database identity is `subjectId`, while the orchestrator scope uses `readerId`. Neither contract defines an alias or trusted identity mapping.

The pipeline currently cannot call the PostgreSQL port directly. A real server composition adapter must resolve authenticated identity, construct the port with server-owned identifiers, open `run`, read the locked database authorization snapshot, compare it with the pipeline's trusted context, build the complete idempotent row, insert it, commit, and return a publication acknowledgement only after `run` resolves.

## Publication-fence limitation

The pipeline publisher envelope exposes a generic `snapshot`, `policyRevision`, and `claimSetRevision`. It does not explicitly expose the fence's manifest digest, chapter ordinal, progress revision, source-catalogue revision, or exact evidence-set digest as separately checked fields.

The PostgreSQL adapter currently checks the locked reader/work/edition progress revision and authorization flag. Its documented schema does not implement the complete reading-fence, source-catalogue, evidence-index and evidence-grant revalidation contract.

Do not infer that a generic object or revision string contains these guarantees. A production adapter must validate their exact values inside the same transaction that inserts the answer.

## What this harness does and does not prove

- It proves the reviewed interfaces are not directly composable.
- It records the missing bindings and transaction protocol.
- It does not implement an adapter.
- It does not import unmerged PR code.
- It does not prove semantic claim verification, authentication, RLS, or production readiness.

## Required next step

Implement the adapter only after the canonical publication command and publication fence are reconciled. The adapter must be lossless, fail closed, bind authenticated identity and the exact evidence grant, perform all final revision checks in one PostgreSQL transaction, and reveal no candidate text before commit.

## Run

```sh
node --test packages/hoid-core/policy-postgres-contract-harness.test.mjs
```

All test values are synthetic identifiers and field names. No private EPUB bytes, passages, summaries, embeddings, public Q&A text, or provider credentials are included.
