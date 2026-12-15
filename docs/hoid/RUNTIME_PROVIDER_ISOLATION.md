# Runtime provider-input isolation

The runtime must not pass host-owned authorization state by reference to a model provider or semantic reviewer. Both are untrusted ports: each receives a bounded, detached, deeply frozen JSON snapshot. The runtime retains original evidence and progress snapshots for authorization and publication decisions.

The snapshot rejects cycles, accessors, sparse arrays, extra array properties, symbols, exotic prototypes, hidden properties, non-finite numbers, non-JSON values, and depth/node-budget overruns. Evidence IDs must also be unique within one retrieval batch.

This is an in-process mutation boundary, not a sandbox against malicious native code, a process boundary, authentication, semantic spoiler detection, or a transactional database implementation. The provider and reviewer outputs remain untrusted. Production publication must enforce compare-and-swap against the authoritative progress revision and commit the response plus receipt in one transaction.

Run:
```sh
node --test src/hoid/runtime/createHoidRuntime.test.cjs
```
