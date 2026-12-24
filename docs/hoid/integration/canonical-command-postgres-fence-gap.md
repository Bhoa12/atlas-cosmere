# Canonical publication command to PostgreSQL fence gap

## Audited immutable snapshots

This contract audit compares three separate open pull-request snapshots:

- PR #847 reading publication fence, head `34071a502782f176ab36f6eba7b3d4f86b82f480`.
- PR #849 canonical publication command, head `cb8a24c6e32f7c3f3b1411e776e67c0f4ad17bbd`.
- PR #776 PostgreSQL answer publication adapter, head `81f912420501e18f1f12952bba7b6881b17bfd71`.

No source branch is imported, merged, or treated as present in `main`.

## Confirmed mismatch

The reading fence and canonical command preserve reader/work/edition scope, manifest digest, progress revision, chapter ordinal, authorization revision, source-catalogue revision, exact evidence-set digest, evidence-grant ID, and answer text/digest.

The PostgreSQL adapter currently accepts server-supplied `subjectId`, `workId`, and `editionId`. Its locked progress snapshot contains `revision`, `workId`, `editionId`, `maxUnitOrder`, and `authorized`. Its insertion row contains `idempotencyKey`, `workId`, `editionId`, `progressRevision`, and `answer`.

The following bindings are not defined by the reviewed contracts:

- `readerId` to authenticated database `subjectId`;
- `chapterOrdinal` to database `maxUnitOrder`;
- `manifestDigest` and `sourceCatalogRevision` to durable authoritative rows;
- `authorizationRevision` and `evidenceGrantId` to a grant record that is revalidated under the transaction;
- `evidenceSetDigest` to the exact still-authorized evidence set;
- `answer.digest` and a server-generated idempotency key to the persisted answer row.

A generic progress revision cannot stand in for these independent dimensions.

## Required production boundary

A future adapter must resolve authenticated identity and canonical work/edition scope on the server, lock or compare all authoritative records, revalidate the evidence grant and complete fence, insert the answer and provenance, and commit before returning publication metadata. Every comparison must occur within the same transaction or equivalent serializable compare-and-swap boundary.

Provider generation must remain outside the transaction. Candidate answer text must not be exposed before successful commit. A serialization retry must start from a fresh trusted context and must not reuse stale evidence or a stale candidate.

## What this harness proves

The tests use literal interface snapshots and synthetic field names. They prove that a structural cast from the current canonical command to the current PostgreSQL adapter would drop required scope, fence, grant, or idempotency information.

They do not import unmerged PRs, run a live database, authenticate a reader, verify claim entailment, or demonstrate production RLS. These limits are intentional until the dependencies are available together on a branch based on `main`.

## Validation

```sh
node --test packages/hoid-core/canonical-postgres-fence-contract-harness.test.mjs
```

No private EPUB bytes, copyrighted passages, Q&A text, transcript, summary, theory, embedding, or provider credential is included.
