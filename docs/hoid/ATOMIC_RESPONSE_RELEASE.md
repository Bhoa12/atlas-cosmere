# Atomic response release boundary

This module is the final all-or-nothing publication gate. It is intentionally provider-neutral and does not generate text or discover semantic dependencies.

## Required inputs

- A server-authenticated reader identity.
- A server-issued progress snapshot ID and safe integer revision.
- A non-empty set of uniquely identified claims.
- A response represented as plain JSON data.
- SHA-256 digests for the evidence used by the response.

Each claim is passed to the injected deterministic `authorizeClaim` port. Every claim must return exactly `{ allowed: true, code: "AUTHORIZED" }`. One denial or unavailable authorization rejects the complete response; no partial response is published.

## Atomic persistence contract

The injected `publisher.publishIfRevisionMatches(command)` must, inside one database transaction:

1. Lock or conditionally compare the reader's current progress revision.
2. Confirm it still equals `expectedProgressRevision`.
3. Persist the complete response, claim IDs, evidence digests and snapshot ID.
4. Commit all writes together, or write nothing.

It must return `{ committed: true, currentRevision }` only after commit. A revision mismatch, ambiguous result, exception, or partial write is a denial. This repository change defines the port; it does not claim to implement PostgreSQL.

## Security limits

- The caller must obtain reader identity and progress from trusted server-side authorities, never request JSON from the mobile client.
- Evidence digests identify provenance but do not prove that the semantic dependency set is complete.
- The semantic reviewer remains a separate trust boundary and must be authenticated and auditable.
- The caller must re-run the full response review after any claim is rewritten or removed.
- No copyrighted EPUB text is stored or emitted by this module.
