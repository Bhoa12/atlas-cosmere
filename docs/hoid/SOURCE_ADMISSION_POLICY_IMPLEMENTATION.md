# Hoid source admission policy — snapshot hardening

Status: executable provider-neutral metadata policy with strict record snapshots. Integration with the production retrieval adapter remains pending.

## Trust boundary

The module accepts only metadata records and grants assembled by the trusted server composition root. It does not sandbox arbitrary JavaScript objects: Proxy reflection traps may execute during prototype/key/descriptor inspection. Reflection failures are caught and denied. Do not pass client-controlled objects or arbitrary plugin objects directly to this module.

## Enforced rules

- Source records and grants must be plain own-data records with an exact key allowlist; accessors, unexpected prototypes, symbol/extra keys, and non-enumerable fields are rejected.
- Work and lineage arrays must be ordinary dense arrays containing non-empty strings.
- Registry access uses native Map intrinsics, bypassing overridden subclass methods; incompatible Proxy-wrapped Maps are rejected.
- Source records require an explicit non-negative safe-integer reading-unit ceiling.
- Unknown spoiler classification fails closed.
- Evidence retrieval requires an approved source and approved ancestors.
- Missing lineage records and lineage cycles deny access.
- Quarantined ancestors deny access to every derivative.
- Every source in the lineage must be scoped to the requested work; cross-work sources are denied by this work-specific grant.
- Metadata-only records cannot provide narrative evidence.
- Every source and the grant must match the active policy version.
- Every ancestor's reading-unit ceiling must fit within the reader's authorized progress.

## API

- `validateSourceRecord(record)`
- `resolveSourceLineage(sourceId, registry)`
- `authorizeSourceForEvidence({ sourceId, registry, grant, currentPolicyVersion })`

The registry is a Map keyed by source ID. The grant must come from the trusted server-side authorization layer; client-provided progress is not trusted.

## Explicit non-goals

This module does not authenticate readers, validate edition identity against a database, perform atomic PostgreSQL publication, classify public event content, or import private EPUBs. A source must not be marked approved merely because its metadata passes validation.

## Verification

Run:

```sh
node --test packages/hoid-core/source-admission-policy.test.mjs
```

The focused tests cover admission, unknown classification, inherited quarantine, missing/cyclic lineage, cross-work scope, metadata-only records, stale policy, progress bounds, accessor rejection, overridden Map methods, incompatible Proxy registries, and unexpected keys.
