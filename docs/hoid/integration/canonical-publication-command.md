# Canonical publication command

## Purpose

Define one lossless hand-off contract between the generation/authorization pipeline and the durable answer publisher. This addresses a concrete incompatibility in the current proposals: the reading fence carries a manifest digest, chapter ordinal, authorization revision, source-catalogue revision and evidence-set digest, while the atomic publisher proposal currently accepts only a smaller set of revision fields.

## Contract

`buildCanonicalPublicationCommand({ fence, evidenceGrant, answer })`:

- accepts the immutable server-side fence captured before retrieval;
- requires a server-issued evidence grant bound to the same reader, work, edition and exact evidence-set digest;
- preserves all revision and digest dimensions in `expected`;
- returns a frozen command with server-derived scope and candidate answer metadata;
- rejects malformed records, accessors, unknown fields, missing values and grant mismatches.

The mapping from `bookId` to publisher `workId` is explicit. No security dimension is collapsed into another revision number or silently discarded.

## Required publisher behavior

The persistence adapter must consume this command and, in one durable transaction:

1. authenticate and re-resolve the reader/work/edition scope;
2. compare every field in `expected` against authoritative state;
3. verify that `evidenceGrantId` remains active and still resolves to the same evidence-set digest and scope;
4. insert the complete answer and its provenance only if every comparison succeeds;
5. commit before returning publication metadata.

The adapter must not treat a successful in-memory validation as a transaction. It must not return candidate answer text before commit. On any mismatch or rollback, discard the candidate and restart authorization and generation.

## Security boundary

This module validates structural binding only. It does not authenticate the session, authorize evidence, prove semantic entailment, detect hidden spoilers in generated prose, or implement database isolation. Provider adapters never receive authority to construct the fence or evidence grant.

The evidence-set digest is metadata-only and must be computed server-side over stable evidence identifiers and provenance metadata. Do not include copyrighted passage text in the digest input or repository.

## Verification

Run:

`node --test packages/hoid-core/canonical-publication-command.test.mjs`

Tests use synthetic identifiers and answer text. No private EPUB bytes, excerpts, summaries or embeddings are included.
