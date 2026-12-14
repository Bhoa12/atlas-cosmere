# Atomic answer release contract

## Purpose

An answer may be generated against progress revision N and become unsafe before delivery if the reader advances to revision N+1. The release gate re-reads progress under a database row lock and publishes only when the authorization receipt still matches.

## Trust boundaries

- `authenticatedReaderId` MUST come from a server-verified session. Never accept it from the request body.
- The receipt MUST be issued by the server-side authorization pipeline after evidence retrieval, claim support checks, and spoiler review.
- The model/provider is not an authority and must not mint or modify receipts.
- The answer is untrusted until this release gate succeeds.

## Transaction adapter contract

`repository.transaction(callback)` MUST execute the callback on one database transaction and connection.

The transaction object MUST expose:

- `lockProgressForUpdate({ readerId, workId, editionId })`: reads the canonical progress row using a row-level write lock (for PostgreSQL, SELECT ... FOR UPDATE).
- `insertAnswer(record)`: inserts the answer and idempotency key using that same transaction and connection.

The adapter MUST enforce a unique constraint on the idempotency key scoped to the authenticated reader. It MUST roll back on exceptions. It MUST NOT implement these operations as separate autocommit queries.

## Release semantics

1. Validate the server-issued receipt shape.
2. Derive reader scope from the authenticated session.
3. Begin a transaction.
4. Lock the progress row for reader/work/edition.
5. Compare manifest digest and exact monotonic revision with the receipt.
6. If missing or stale, return without inserting an answer.
7. If current, insert the answer and its evidence/decision digests atomically.
8. Commit before the API reports publication.

The gate does not itself perform semantic spoiler detection or prove claim support. It assumes the receipt was issued only after those checks. Any failed or unavailable check must prevent receipt issuance.

## Concurrency

Progress updates for the same reader/work/edition must update the same row and increment its revision transactionally. The row lock serializes an update racing with answer publication:

- If progress commits first, release observes the newer revision and discards the answer.
- If release locks and commits first, the answer was authorized at the revision it records; a later progress update does not retroactively alter that authorization.

Use a consistent lock order across all write paths to avoid deadlocks.

## Limitations

This repository module defines the orchestration contract and tests it with an in-memory adapter. It is not a PostgreSQL implementation, authentication system, or complete spoiler filter. Production readiness requires a real adapter, migrations, integration tests against PostgreSQL, and a server-issued authorization receipt.
