# Source provenance runtime validation hardening

The JSON Schema is the interchange contract, but the original test helper only checked a subset of its nested constraints. This module adds a dependency-free runtime validator for untrusted JavaScript values.

## Guarantees
- Validates nested allow-lists, enums, digest formats, safe unit counts, timestamps and lifecycle invariants.
- Rejects accessors without invoking them, class instances and symbol-keyed data.
- Keeps metadata-only and structure-only records ineligible for narrative authorization.
- Requires local-byte and manifest hashes, unit coverage and verification time before an evidence-indexed record is accepted.
- Returns stable `{ path, code }` diagnostics; it never includes source text.

## Boundary
This validator checks a record's shape and internal consistency. It does not authenticate the actor, calculate hashes, prove a manifest's correctness, enforce monotonic transitions, or authorize a claim for a reader. Those remain server-side operations.
