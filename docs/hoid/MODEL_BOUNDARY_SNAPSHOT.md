# Model boundary snapshots

## Purpose

Model adapters must not receive caller-owned mutable objects. Validation followed by passing
the original object leaves a time-of-check/time-of-use gap: a caller can mutate the request
after validation or while an asynchronous adapter is running.

`snapshotJson` creates a bounded, deeply frozen copy before the model boundary. It rejects
JavaScript Proxies before reflection, accessors without invoking them, hidden and symbol
properties, sparse arrays, custom prototypes, cycles, non-finite numbers, and non-JSON values.

## Contract

- Input is JSON-like data composed only of null, booleans, finite numbers, bounded strings,
  dense arrays, and plain records.
- Objects are copied into null-prototype records; arrays remain arrays.
- Every copied object and array is frozen.
- Limits for depth, node count, and string length are validated before traversal.
- Rejection is fail-closed and returns a stable error code.

## Integration requirement

A provider port must snapshot the request and pass only the snapshot to its adapter. It must
not validate the original request and then pass that original object onward. Provider results
must also be snapshotted before normalization or downstream use.

## Runtime boundary

This module uses Node.js `node:util` and belongs in the server/runtime layer. It must not be
imported into the Expo/React Native client bundle. The client may perform UX validation, but
the server remains authoritative for model-boundary safety.

## Limitations

This protects the structural boundary; it does not authenticate a provider, establish factual
correctness, detect spoilers, or authorize publication. Those remain separate controls.
