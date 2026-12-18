# Hoid atomic answer pipeline

## Purpose

This provider-neutral coordinator composes authentication, progress retrieval, chapter/edition evidence authorization, generation, semantic validation, and atomic publication. It does not implement a session store or database transaction.

## Trust boundary

The public entry point accepts an opaque `sessionHandle`, never a caller-asserted `principalId` or client-supplied progress object. The `authenticateSession` adapter must validate a server-issued session and derive the principal identity. It must not trust an identity copied from request JSON.

The request envelope and port table are snapshotted through own data-property descriptors. Adapter outputs (authenticated principal, progress envelope/map, retrieval envelope, nested authorization input, provider draft, semantic verdict, and publication receipt) are independently snapshotted before their fields are read. Accessors, extra keys, and non-plain objects are rejected at these record boundaries. Dynamic progress-map keys are copied as own data properties.

## Required production port guarantees

- `authenticateSession` validates the opaque handle against a verified server session and returns the authoritative principal ID.
- `getAuthenticatedProgress` reads the progress for that principal from trusted storage.
- `retrieveCandidates` separates authorization metadata from private evidence payload handles.
- `generateDraft` receives only payload handles whose IDs appear in server-generated authorization receipts; extra retrieved payloads (including later-chapter and unrelated candidates) are never forwarded.
- Each forwarded payload handle is independently snapshotted as an exact `{ opaqueHandle }` data record, bounded to 4096 characters and frozen before provider invocation; accessors, extra fields, empty handles and malformed values cause abstention.
- Evidence payload handles remain opaque to the coordinator. Their resolver must enforce the same authorization scope and must not expose raw full-text passages beyond the authorized reading unit.
- `validateDraft` independently verifies every generated claim against authorized evidence. Structural ID matching alone does not establish semantic entailment.
- `publishIfProgressUnchanged` compares the exact progress revision and persists the answer plus the server-produced authorization receipts (never provider-supplied claim objects) in one database transaction.

## Failure policy

Malformed input, missing ports, authentication failure, missing evidence, authorization denial, provider failure, semantic validation failure, revision conflict, or publication error results in abstention. There is no unfiltered fallback.

## Limits and copyright

This module is orchestration, not a complete production security boundary. Production adapters must enforce authentication, bounded input decoding, evidence completeness, semantic entailment, and transactional publication. Tests use synthetic IDs and opaque handles only. Private EPUB bytes, excerpts, embeddings, and full-text passages must remain in user-controlled storage.

## Local draft-to-receipt binding

The coordinator performs a deterministic structural check before semantic validation: the provider draft must contain exactly one claim record for every server-authorized claim receipt, with the same claim ID and exactly the same evidence-ID set. Duplicate, missing, invented, sparse, accessor-backed, or extra claim references cause abstention before semantic validation or publication.

This check is not semantic entailment. The independent `validateDraft` port must still verify that the answer's natural-language statements are supported by authorized evidence. Publication persists only server-generated authorization receipts, never provider claim objects.
