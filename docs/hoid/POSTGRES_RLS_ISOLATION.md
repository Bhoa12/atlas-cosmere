# Hoid PostgreSQL row-level security

## Security model

Hoid progress and published answers are tenant-scoped by PostgreSQL RLS. The policy identity is derived from `session_user` and an owner-managed `hoid_principal_bindings` table. It is deliberately **not** derived from a caller-settable custom GUC, request JSON, or model output.

Each database login role must map to exactly one Hoid subject. The application must authenticate the reader before selecting the corresponding restricted database identity. A pooled connection must not retain one reader's identity for another request: reset the session, establish the authenticated role for the transaction, and verify it before any query. If the deployment uses one shared database login for all readers, this mapping does not isolate those readers; use distinct database identities or replace this adapter with a separately audited trusted identity mechanism.

## Migration and grants

Apply `001_answer_publication.sql` followed by `002_reader_row_level_security.sql` as the schema owner. Provision one NOLOGIN/LOGIN role per deployment identity as appropriate, insert its binding through a privileged provisioning path, and grant only the required table privileges. Never grant the runtime role access to `hoid_principal_bindings`, ownership, BYPASSRLS, or membership in another reader's role.

The migration enables and forces RLS on both tables. Progress supports own-row SELECT/INSERT/UPDATE. Published answers support own-row SELECT/INSERT only; UPDATE and DELETE are intentionally unavailable. The helper is SECURITY DEFINER with a fixed search_path and reads the immutable login identity (`session_user`).

## Operational caveats

- Superusers and roles with BYPASSRLS bypass row policies; application connections must never use them.
- Table owners are subject to policies because FORCE ROW LEVEL SECURITY is enabled, but privileged migration/administration remains trusted.
- The current node-postgres adapter accepts a pool; production composition must bind each authenticated request to the matching database role safely. Do not call `SET SESSION AUTHORIZATION` from untrusted input.
- Role-per-reader connection provisioning may not scale for every deployment. A future shared-pool design requires a separately reviewed identity mechanism (for example, short-lived signed claims verified inside a restricted database function); simply setting a custom GUC is not a security boundary.
- The integration test uses synthetic subjects and PostgreSQL CI only. It does not certify production IAM, pool hygiene, network security, or the whole application.

## Validation

Run with a PostgreSQL service and `HOID_PG_URL`:
```sh
node --test packages/hoid-core/postgres-row-level-security.integration.test.mjs
```
