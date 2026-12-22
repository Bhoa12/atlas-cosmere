# Hoid source admission policy — implementation notes

Status: executable provider-neutral policy module; integration with the production retrieval adapter remains pending.

## Boundary

`source-admission-policy.mjs` consumes source metadata only. It never opens EPUBs, fetches URLs, embeds passages, or sends content to a model.

## Rules enforced

- Source records must have explicit IDs, work scope, lineage, admission state, spoiler scope/level, and policy version.
- Unknown spoiler classification fails closed.
- Evidence retrieval requires an approved source and approved ancestors.
- Missing lineage records and lineage cycles deny access.
- Quarantined ancestors deny access to every derivative.
- Every source in the lineage must be scoped to the requested work; cross-work sources are denied by this work-specific grant.
- Metadata-only records cannot provide narrative evidence.
- The grant's policy version must equal the active policy version.
- A source reading-unit ceiling cannot exceed the reader's authorized progress.

## API

- `validateSourceRecord(record)`
- `resolveSourceLineage(sourceId, registry)`
- `authorizeSourceForEvidence({ sourceId, registry, grant, currentPolicyVersion })`

The registry is a `Map<sourceId, sourceRecord>`. The grant must come from the trusted server-side authorization layer; client-provided progress is not trusted.

## Explicit non-goals

This module does not authenticate readers, validate edition identity against a database, perform atomic PostgreSQL publication, classify public event content, or import private EPUBs. Those remain separate ports and integration tasks. A source must not be marked approved merely because this module can validate its metadata.

## Verification

Run:

```sh
node --test packages/hoid-core/source-admission-policy.test.mjs
```

The test suite covers valid admission, unknown classification, inherited quarantine, missing/cyclic lineage, cross-work scope, metadata-only records, stale policy, and progress-boundary violations.
