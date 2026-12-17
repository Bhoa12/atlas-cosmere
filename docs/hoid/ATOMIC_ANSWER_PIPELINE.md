# Hoid atomic answer pipeline

## Purpose

This provider-neutral coordinator composes authentication, progress retrieval, chapter/edition evidence authorization, generation, semantic validation, and atomic publication. It does not implement a session store or database transaction.

## Trust boundary

The public entry point accepts an opaque `sessionHandle`, never a caller-asserted `principalId` or client-supplied progress object. The `authenticateSession` adapter must validate a server-issued session and derive the principal identity. It must not trust an identity copied from request JSON.

The request envelope and port table are snapshotted through own data-property descriptors. Accessors, extra keys, and non-plain objects are rejected before any adapter runs.

## Required production port guarantees

- `authenticateSession` validates the opaque handle against a verified server session and returns the authoritative principal ID.
- `getAuthenticatedProgress` reads the progress for that principal from trusted storage.
- `retrieveCandidates` separates authorization metadata from private evidence payload handles.
- `generateDraft` receives only evidence whose dependencies passed the chapter/edition gate.
- `validateDraft` independently verifies every generated claim against authorized evidence. Structural ID matching alone does not establish semantic entailment.
- `publishIfProgressUnchanged` compares the exact progress revision and persists the answer in one database transaction.

## Failure policy

Malformed input, missing ports, authentication failure, missing evidence, authorization denial, provider failure, semantic validation failure, revision conflict, or publication error results in abstention. There is no unfiltered fallback.

## Limits and copyright

This module is orchestration, not a complete production security boundary. Production adapters must enforce authentication, bounded input decoding, evidence completeness, semantic entailment, and transactional publication. Tests use synthetic IDs and opaque handles only. Private EPUB bytes, excerpts, embeddings, and full-text passages must remain in user-controlled storage.
