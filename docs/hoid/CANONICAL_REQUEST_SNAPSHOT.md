# Canonical request snapshot

The pipeline must snapshot caller-owned request data synchronously, before its first
await, and use only that detached value for every later stage. The snapshot is a
JSON-shaped data contract, not a general JavaScript object serializer.

Accepted values: null, strings, booleans, finite numbers, dense arrays, and plain
records (including null-prototype records). Rejected values: functions, undefined,
bigints, symbols, accessors, hidden properties, cycles, sparse arrays, array side
properties, and exotic prototypes.

The helper does not establish trust in request meaning, source identity, progress,
or spoiler authorization. Those remain separate authorities. In particular, the
host must resolve progress from its authoritative store and bind it to the invocation;
a request-supplied progress value is not authoritative.

Integration requirement: call `snapshotRequest(request)` before any asynchronous
stage, then pass the returned snapshot—not the caller-owned object—to all stages.
Treat snapshot failure as a non-publication result. Tests use synthetic metadata only;
no private EPUB text is included.
