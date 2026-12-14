# Hoid PostgreSQL integration review

Date: 2026-12-14

## Scope

This review inspects the open reader-progress proposal (#632) and the current application entry points on `main`. It does not modify that proposal or any existing branch. It records concrete integration risks before a server runtime is assembled.

## Verified repository state

- The default branch is `main`; the reviewed base commit is `0bc019f1f98906f24aac7ebc3a9f658e42022f94`.
- The root `package.json` contains only the Expo application scripts and dependencies. It has no server start/test scripts and no PostgreSQL driver.
- The current `src/screens/HoidScreen.tsx` performs a direct request to `api.openai.com` when a user supplies a key, and its fallback returns hard-coded narrative assertions.
- `src/context/CosmereContext.tsx` seeds demo reading progress. Client state therefore cannot be used as an authorization source.
- PR #632 proposes a PostgreSQL progress adapter and a `BIGINT` revision column. Its focused test workflow runs the repository tests against an in-memory store; it does not start PostgreSQL or exercise the SQL adapter against a real database.

## Concrete PostgreSQL compatibility defect in PR #632

The SQL adapter selects `revision::int AS revision`, while the migration declares `revision BIGINT`. PostgreSQL's `int` cast is a signed 32-bit integer, so a valid BIGINT revision above 2,147,483,647 will fail or overflow at the SQL boundary even though the domain uses JavaScript safe integers. The schema and adapter therefore disagree about the supported revision range.

Required correction before production:
- Return `revision::text` from PostgreSQL.
- Parse the decimal string in the adapter with a strict positive safe-integer check (or deliberately constrain the schema to INT and document that bound).
- Add boundary tests around 2,147,483,647 and the chosen maximum.

## Concurrency validation gap

The in-memory test named “concurrent writers cannot both commit one revision” validates the repository against a JavaScript Map implementation whose compare-and-swap is synchronous within each call. It does not validate PostgreSQL transaction isolation, advisory-lock behavior, rollback paths, pool release, or independent database connections.

Required integration test against disposable PostgreSQL:
1. Apply the migration to an empty database.
2. Run two independent pool clients against the same progress key and expected revision.
3. Assert exactly one update succeeds and the other returns conflict.
4. Verify the persisted row and revision after both transactions.
5. Inject a query failure after BEGIN and assert rollback and client release.
6. Verify account/work/edition/manifest isolation with actual SQL.
7. Test revision boundary handling.

## Required server integration sequence

1. Keep Expo and the server as separate deployable processes.
2. Add a server workspace with its own scripts, runtime pin and dependency lock.
3. Add authentication middleware; derive reader identity exclusively from the verified session.
4. Resolve work, edition and manifest IDs through a verified catalog. A declared bibliography entry is not an ingested source.
5. Wire the progress repository to the PostgreSQL adapter and run the real-database suite.
6. Add evidence storage/retrieval with source hash, edition, manifest revision and verified chapter locator.
7. Execute evidence authorization, claim provenance, semantic entailment and spoiler assessment as separate mandatory gates.
8. Publish only in a transaction that rechecks the exact progress revision captured before generation; otherwise discard the generated answer.
9. Keep the Expo screen unavailable until the authenticated endpoint and session provider are deployed and end-to-end tested.

## Release blockers

- No production authentication/session provider is configured.
- No PostgreSQL instance or disposable integration database is configured in this repository.
- The private EPUB bytes are not available in this repository execution. No chapter map, passage, summary or evidence is claimed as ingested.
- No provider-independent end-to-end answer pipeline is integrated into the Expo application.

## Source hygiene

The declared catalog remains metadata only: 17 titles from `cosmere.epub`, plus seven declared Roshar works (five principal novels whose titles are not resolved here, `Danzante del Filo`, and `Esquirla del amanecer`). No EPUB bytes, excerpts or plot-derived test fixtures are included.
