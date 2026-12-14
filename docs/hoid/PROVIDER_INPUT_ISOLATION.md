# Provider input isolation

The vertical answer flow must treat the selected model provider as replaceable and untrusted. A provider must never receive references to host-owned authorization objects.

`snapshotJson` creates a bounded, detached JSON snapshot and recursively freezes it. It rejects accessors without invoking them, cycles, sparse arrays, symbols, exotic prototypes, non-finite numbers, non-JSON values, and depth/node-budget overruns.

The flow passes only this snapshot to `provider.generate`. Draft validation continues to use the original trusted context and evidence held by the host. This prevents a provider implementation from mutating chapter ceilings, evidence IDs, or provenance between retrieval and validation.

Limits are configurable for the helper; defaults are 24 levels and 20,000 visited nodes. The snapshot is an in-process boundary, not a sandbox against malicious native code or a substitute for process isolation. Provider outputs remain untrusted and must be validated independently.

Run:
```sh
node --test src/hoid/integration/snapshotJson.test.cjs src/hoid/integration/safeAnswerFlow.test.cjs
```
