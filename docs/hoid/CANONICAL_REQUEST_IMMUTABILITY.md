# Canonical request immutability

The canonical request is detached from caller-owned data by `snapshotRequest`
and deep-frozen synchronously before the first asynchronous stage. This prevents
a provider or pipeline stage from widening the requested work/progress scope by
mutating shared request objects.

This is a structural integrity control only. It does not authenticate reader
progress, freeze mutable context/evidence returned by dependencies, or replace
the publisher's atomic compare-and-publish operation. Those remain separate
trust boundaries and must be validated independently.
