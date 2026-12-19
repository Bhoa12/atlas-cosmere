# Atomic answer publication port

## Purpose
The final spoiler check and answer persistence must share one database transaction. A pure authorization guard cannot close the race between its final read and a later write.

## Port contract
The adapter exposes `transaction.run(work)`. It must begin a transaction, pass a context exposing `readAuthorizationSnapshot()` and `insertPublishedAnswer(row)`, execute both operations on that same transaction, and resolve only after commit succeeds. It must reject on rollback or commit failure.

The application calls `publishAnswerAtomically` with the server-derived pre-generation snapshot, candidate answer, exact work/edition scope, and an opaque `idempotencyKey` (16–200 characters). The function re-reads current authorization inside the transaction, invokes the release guard, and inserts only if the snapshot is unchanged and every citation remains inside the completed-unit boundary. The adapter must persist that exact key with a unique database constraint; retries with the same key must not create duplicate published answers.

## Required database behavior
- Protect the final progress read against concurrent progress updates until commit (serializable isolation, row lock, or conditional write/CAS in the same transaction).
- Enforce a unique constraint on `idempotencyKey`.
- Record the authoritative progress revision and exact work/edition IDs.
- Never report commit success before the database confirms it.

## Failure behavior
Missing methods, read failures, insert failures, commit failures, malformed inputs, revoked authorization, and progress drift all return `published: false`. No provider SDK, HTTP framework, database SDK, or EPUB parser is imported.

## Scope and limitations
This is an executable port contract and orchestration helper with deterministic tests. It is not a production database adapter and does not prove that an adapter uses correct isolation. A PostgreSQL implementation still needs integration tests with concurrent transactions and real constraints.

## Privacy and copyright
Only generated answer payloads and structural citation identifiers cross this boundary. Private EPUB bytes and copyrighted passages are not read or stored by this module.
