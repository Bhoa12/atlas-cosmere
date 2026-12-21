# Hoid — guarded answer orchestration

## Purpose
Compose reader disclosure authorization with provider-neutral generation, claim verification, and a final compare-and-publish boundary. This module contains no provider SDK, database client, EPUB text, or narrative passages.

## Required server ports
- `authorization.authorizeReaderQuestion({ readerId, question, readingContext })`: server-side authorization. It must resolve authenticated progress, catalog admission, cross-work gates, source/evidence authorization, and return a server-minted opaque `publicationGuard` plus the complete evidence ID set. Denial or incomplete evidence returns no valid grant.
- `model.generate({ question, readingContext, evidenceIds })`: provider adapter. It receives opaque evidence IDs, not raw EPUB passages. A trusted retrieval adapter may resolve authorized evidence inside the server boundary, but must not broaden the grant.
- `verifier.verify({ draft, evidenceIds, readingContext })`: checks every claim against the exact authorized evidence set and reading boundary. Every claim must carry a non-empty `evidenceIds` list containing only granted IDs; all granted evidence must be referenced. Semantic support must still be independently established.
- `publisher.publishIfCurrent({ readerId, publicationGuard, answer })`: database adapter. It must atomically compare the guard's progress/catalog revisions with current values and publish in the same transaction. A stale guard must return `published:false`.

## Execution order
1. Validate request and port contracts.
2. Snapshot the top-level request envelope, reading context, and port method records from own data descriptors; do not invoke getters or trust inherited methods. Port adapters must expose one own data method each.
3. Authorize before any model call.
4. Generate a draft only from the authorized scope.
5. Reject malformed, unbound, out-of-grant, or orphan evidence references.
6. Verify every claim semantically.
7. Atomically publish only if the publication guard remains current.

## JavaScript proxy boundary
Own-property descriptor inspection avoids ordinary property `get` operations and accessor invocation. It does **not** make arbitrary Proxy objects side-effect-free: reflection operations such as `getPrototypeOf`, `ownKeys`, and `getOwnPropertyDescriptor` can execute Proxy traps. The implementation catches inspection failures and fails closed before invoking authorization/model/verifier/publisher ports. Callers must still pass plain data records created inside the trusted server boundary; this validation is not a sandbox for hostile JavaScript objects and cannot undo side effects performed by Proxy traps.

## Operational limits
The orchestrator never returns draft text. Provider exceptions, authorization failures, verifier failures, and stale publication guards fail closed. The module does not claim that a concrete provider, PostgreSQL transaction, or private EPUB ingestion has been connected; those are composition-root responsibilities.

## Tests
Run:
`node --test packages/hoid-core/answer-disclosure-orchestrator.test.mjs`

Fourteen tests cover ordering, no generation after denial, malformed grants, evidence-reference binding, ordinary property-get avoidance, fail-closed Proxy reflection errors, accessor-backed top-level input rejection, accessor-backed port rejection, unsupported claims, stale publication guards, dependency failures, and invalid requests.
