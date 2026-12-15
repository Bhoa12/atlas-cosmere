# Authoritative reading progress

## Purpose

The mobile application may propose a reading position, but it never authorizes narrative access. The server resolves the selected work and edition against its verified catalog, validates the position against the edition's structural maximum, then asks a persistence adapter to atomically compare and advance the reader's progress.

## Contract

`recordAuthoritativeProgress(input, { catalog, store })` accepts only:

- Reader identity: injected by the authentication adapter through `getAuthenticatedReaderId()`; it is never accepted from the request body.
- `workId`, `editionId`: catalog identifiers.
- `manifestDigest`: SHA-256 digest of the verified EPUB navigation/spine manifest.
- `ordinal`: zero-based verified reading-unit ordinal.
- `expectedRevision`: revision observed by the caller.

Unknown properties, malformed identifiers, unverified editions, out-of-range positions, unavailable dependencies, and ambiguous persistence outcomes fail closed.

## Persistence adapter requirement

`store.compareAndAdvance` MUST execute a single transaction that:

1. locks or conditionally updates the reader/work/edition progress row;
2. compares the persisted revision with `expectedRevision`;
3. refuses stale revisions and ordinal regressions;
4. validates that the manifest digest still matches the catalog revision;
5. writes the new ordinal and increments the revision;
6. returns `{ status: 'advanced', revision }` only after commit.

A non-transactional read followed by a write does not satisfy this contract. The included module does not claim to implement authentication, a database, or EPUB ingestion; those remain service-adapter responsibilities.

## Spoiler boundary

Only the persisted, server-authoritative tuple may be passed to evidence retrieval and the answer release gate. Client context, local defaults, cached chapter labels, and provider output must never increase the authorized ordinal.

## Sources

The private EPUB bibliography supplied by the user is a catalog declaration only. This module does not claim those files have been ingested or inspected. It stores no copyrighted narrative text.
