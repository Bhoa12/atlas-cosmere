# Trusted answer service boundary

## Purpose

The low-level atomic answer pipeline accepts ports as part of its internal orchestration input. It must not be exposed directly as an HTTP, UI, tool, or model-facing handler because that would allow a caller to substitute authentication, retrieval, validation, or publication adapters.

## Composition rule

Production composition must call `createHoidAnswerService(trustedPorts)` once in the server bootstrap. The factory:

- snapshots an allowlisted set of own data properties;
- rejects accessors, unexpected keys, exotic prototypes, and missing/non-function ports;
- captures adapter references in a frozen closure;
- returns a request handler that accepts only `sessionHandle` and `question`;
- delegates to the existing atomic pipeline with the captured ports.

Never pass a caller-controlled `ports`, progress snapshot, profile, evidence payload, validator, or publisher into the low-level pipeline.

## Security invariants

1. Authentication and reader identity are server-derived.
2. Progress and evidence retrieval are server adapters.
3. The provider receives only authorized opaque evidence handles.
4. The claim/evidence receipt binding and semantic validation remain mandatory.
5. Publication must be conditional on the original progress revision.
6. Any invalid request or adapter failure abstains without partial output.

## Verification

Run:

```sh
node --test src/hoid/runtime/trusted-answer-service.test.mjs src/hoid/runtime/atomic-answer-pipeline.test.mjs
```

This boundary does not claim that private EPUBs have been imported. Narrative answers remain unavailable until authorized source ingestion and chapter-level evidence indexing are completed.
