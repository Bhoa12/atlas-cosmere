# Provider-boundary input isolation

## Threat

A provider adapter is replaceable and must be treated as untrusted code with respect to host-owned authorization state. Passing mutable context or evidence objects by reference allows a provider implementation to mutate chapter ceilings, evidence locators, or provenance metadata before later validation.

## Control

Use `snapshotJson` to produce a detached, deeply frozen JSON snapshot immediately before crossing the provider boundary. The host retains its original context and evidence objects for subsequent validation and publication. The snapshot rejects accessors (without invoking them), symbols, cycles, exotic prototypes, sparse arrays, non-JSON values, non-finite numbers, and configurable depth/node/string limit violations.

The helper is deliberately not a sanitizer for arbitrary application objects. Call it only after the trusted adapters have produced a bounded JSON-compatible contract. It does not authenticate data, verify evidence, or detect semantic spoilers.

## Required integration

The orchestration layer should create one provider input snapshot containing only the question, authorized context, and verified evidence. Validation must use host-owned snapshots, not provider-returned objects or mutated provider inputs. Provider output remains untrusted and must pass claim-level factual and spoiler checks.

## Validation

Run:

```bash
node --test src/hoid/security/snapshotJson.test.cjs
```

All fixtures use synthetic identifiers and contain no Cosmere prose or private EPUB content.
