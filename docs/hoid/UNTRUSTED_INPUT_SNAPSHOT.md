# Hoid untrusted-input snapshot boundary

## Why it exists

The answer-safety pipeline crosses a trust boundary: retrieval adapters, UI state,
and orchestration callers can supply mutable objects. Accessors and proxies can
throw or return different values on repeated reads. If policy, review binding,
and spoiler gating inspect different versions of an object, the final decision
may not describe one stable payload.

## Contract

`snapshotJson` creates a bounded, recursively frozen copy before any policy
module reads caller data. It accepts only JSON-like primitives, arrays, and
plain records. It rejects:

- accessors and setters (without invoking them);
- proxies that throw during structural inspection;
- sparse arrays and arrays with extra properties;
- symbol properties, cycles, and custom prototypes;
- undefined, functions, bigint, non-finite numbers, and unsupported values;
- inputs exceeding depth, node-count, or string-length limits.

The pipeline returns a typed denial for snapshot or downstream inspection
failures. It never falls back to the original caller-owned object.

## Security limits

This is an in-process integrity boundary, not a cryptographic signature or
source-authentication mechanism. It does not establish that evidence is true,
that a reviewer is independent, or that semantic spoiler assessment is correct.
The final progress revision must still be compared atomically with publication
by the persistence adapter.

## Validation

Run:

```bash
node --test src/hoid/core/snapshotJson.test.cjs src/hoid/core/answerSafetyPipeline.test.cjs
```

All fixtures are synthetic metadata. No EPUB prose or copyrighted passages are
stored in this module or its tests.
