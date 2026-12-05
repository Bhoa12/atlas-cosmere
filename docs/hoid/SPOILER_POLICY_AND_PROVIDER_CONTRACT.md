# Hoid spoiler policy and provider-neutral contract

Status: design contract; not yet wired into runtime.

## Purpose

Hoid must answer using the reader's declared progress, not an inferred global Cosmere timeline. This policy is independent of any model, retrieval engine, vector store, or EPUB parser.

## Canonical reading position

A position is scoped to a work and a versioned reading manifest:

- `workId`: stable catalog identifier, never a display title.
- `manifestId`: immutable edition/navigation manifest identifier.
- `unitId`: stable chapter/section identifier in that manifest.
- `ordinal`: manifest-local monotonic order, validated by the catalog.
- `progressRevision`: monotonic revision of the user's saved progress.

Never compare ordinals across works or manifests. Missing, mismatched, or ambiguous positions fail closed.

## Evidence contract

A retrieved evidence item must carry:

- source work and manifest identifiers;
- stable unit identifier and manifest-local ordinal;
- provenance locator (not a copied passage);
- a claim-support reference produced by a verifier;
- classification: `narrative`, `metadata`, or `user-provided`.

Provider output is untrusted. It cannot grant itself provenance, alter the user's progress, or mark itself spoiler-safe.

## Authorization rule

An evidence item is eligible only when its work and manifest match an explicitly authorized reading scope and its ordinal is at or before that scope's progress. Cross-work answers require independent authorization for every cited work. Unknown work, invalid locator, stale manifest, unsupported claim, or malformed provider output means abstain.

A user may explicitly authorize discussion beyond their progress for a named work. That authorization must be a separate, auditable input; it must not be inferred from a question, a recommendation request, or progress in another work.

## Response pipeline

1. Resolve the question's work scope; if ambiguous, ask for clarification or give only non-narrative metadata.
2. Read a versioned progress snapshot.
3. Retrieve candidate evidence through a provider-neutral interface.
4. Validate provenance and manifest coordinates.
5. Apply spoiler authorization before evidence reaches generation.
6. Generate a structured answer with claim-to-evidence links.
7. Verify every narrative claim against authorized evidence.
8. Re-read progress revision and manifest version; publish only if unchanged.
9. On any failure, return a spoiler-safe abstention without leaking rejected evidence.

Generation is not an authorization step. A post-generation text filter alone is insufficient because it cannot reliably detect every implicit reveal.

## Provider ports

Implementations should depend on interfaces equivalent to:

- `Catalog.resolveWork / getManifest`
- `Progress.readSnapshot`
- `Retriever.search`
- `Provenance.verify`
- `ClaimVerifier.verify`
- `Publisher.compareAndCommit`

Provider-specific SDK types must not cross these boundaries. Adapters translate into Hoid-owned DTOs and normalize errors. Secrets and provider prompts are not persisted with reading evidence.

## Minimum acceptance tests

- Same-work evidence at or before progress is eligible.
- Same-work evidence after progress is rejected.
- An ordinal from another work or manifest is never compared.
- Unknown or stale manifest fails closed.
- A multi-work answer is blocked if any work lacks authorization.
- Provider-supplied authorization/provenance fields are ignored unless verified by trusted ports.
- A progress revision change between generation and commit rejects publication.
- Explicit beyond-progress consent is scoped to the named work and does not silently persist.
- Rejected evidence is absent from model input and user-facing denial text.
- Empty evidence or unsupported claims yield abstention.

## Source catalog and copyright boundary

The user-provided EPUB inventory is a catalog of candidate works only. Inventory presence does not establish that a file or passage is mounted, parsed, or accessible. Runtime ingestion may retain bibliographic metadata, navigation structure, and original, source-grounded summaries. Do not commit full copyrighted book text or quote dumps. If source access or a locator cannot be verified, report that limitation and do not invent a passage or claim to have consulted it.
