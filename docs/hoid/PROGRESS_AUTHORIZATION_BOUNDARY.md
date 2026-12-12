# Hoid progress authorization boundary

## Purpose

This module is a pure, fail-closed policy boundary. It prevents a client-side
reading indicator from being treated as authoritative evidence of reading
progress. It does not itself authenticate users, persist progress, or perform
cryptographic verification.

## Trust model

- The application UI may submit progress proposals, but those proposals are untrusted.
- A server-owned repository must authenticate the reader and issue a signed snapshot.
- The caller injects a verifier backed by a server-held key. A missing verifier,
  verifier exception, or non-true result denies authorization.
- The caller supplies the latest persisted revision. A mismatch denies authorization.
- The catalog is trusted server configuration and binds each work to an edition,
  manifest revision, and maximum chapter.
- Every narrative dependency must be explicit. Empty requirement lists are denied.

## Publication protocol

1. Authenticate the reader.
2. Load the latest server-side progress and catalog.
3. Build the signed snapshot; never sign raw client state without validation.
4. Call `authorizeProgress` with the exact dependencies of the proposed disclosure.
5. Immediately before publication, re-read the progress revision (or use a
   transactional compare-and-swap) and repeat authorization if it changed.
6. Do not send unauthorized evidence or draft text to the client.

The revision check in this module is a precondition, not a substitute for an
atomic database transaction. The persistence layer must enforce compare-and-swap.

## Spoiler policy

A disclosure depending on multiple works is authorized only if every required
work, edition, manifest, and chapter matches the verified snapshot. Unknown,
missing, duplicate, stale, or mismatched data is denied.

## Limitations

This change does not connect the mobile app, create a database, implement key
management, ingest EPUBs, or prove that a dependency catalog is complete.
Those are separate integration tasks. Tests use synthetic identifiers only.
No copyrighted book text is stored here.
