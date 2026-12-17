# Response authorization boundary

This module is a provider-neutral, fail-closed orchestration boundary. It is deliberately
independent of model SDKs, retrieval vendors, EPUB parsers, and persistence.

## Contract

`authorizeResponse({ evidenceIds, progress }, adapters)` returns an immutable allow/deny
decision. Every requested evidence item and every transitive dependency must resolve to a
well-formed, edition- and index-revision-bound evidence record and pass the injected reading
frontier adapter. Any missing record, malformed collection, adapter exception, or denied
frontier rejects the entire response.

Adapters:
- `resolveEvidence(id)`: returns { id, workId, editionId, indexRevision, unitId }.
- `dependenciesFor(evidence)`: returns a dense array of evidence IDs required by that item.
- `authorizeFrontier(evidence, progress)`: returns { allowed: true } only when the exact
  work/edition/index/unit is within the reader's authenticated progress.

The orchestrator deduplicates graph traversal with a visited set and caps traversal at 1,000
unique evidence IDs. Cycles do not cause infinite traversal; graph publication should still
reject cycles separately. This module does not infer dependencies or trust model-generated
claims as evidence.

## Security properties and limitations

- All-or-nothing authorization; no partial response is permitted.
- Sparse arrays, accessors, extra properties, malformed evidence, and unknown dependencies fail closed.
- Progress authenticity and adapter integrity are responsibilities of the host application.
- This module authorizes supplied evidence IDs; it does not prove that generated prose is
  semantically entailed by those sources. A later claim-to-evidence verifier is required.
- No EPUB bytes, copyrighted passages, summaries, or user content are stored here.

## Test

Run with Node.js: `node --test src/hoid/policy/response-authorization.test.mjs`.
