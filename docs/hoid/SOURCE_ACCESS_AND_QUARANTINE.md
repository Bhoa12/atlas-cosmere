# Hoid source access and quarantine policy

## Purpose

This policy decides whether a source's metadata scope is eligible for retrieval for a reader. It is provider-neutral and does not parse EPUBs, call an LLM, or return source text.

## Required trusted inputs

- Reader identity from authenticated server context (subjectId).
- Canonical work identifier resolved by the server (workId).
- Immutable EPUB edition identifier (editionId).
- Completed reading boundary as a monotonically ordered unit within that edition (completedUnit).
- Source metadata: stable ID, source type, publication state, and scope.
- Active quarantine registry loaded from trusted server configuration.

Never accept these authorization fields from the model prompt or an untrusted mobile payload.

## Decision order (fail closed)

1. Reject missing or malformed context, including a missing reader edition.
2. Reject unknown publication states and sources not publicly released.
3. Apply active source-, work-, and global-quarantine rules before scope checks.
4. For work-scoped sources, require exact work **and edition** matches, then require source.maxUnit <= reader.completedUnit.
5. For global sources, require explicit cross-work permission; community and stream sources remain ineligible as global knowledge.

A denial is a normal policy result, not an exception that should be bypassed by a fallback retriever.

## Quarantine semantics

- sourceId quarantines one source and all chunks derived from it, provided ingestion preserves lineage.
- work quarantines every source associated with one work.
- global quarantines all sources, including derivative summaries and embeddings, when their lineage points to the quarantined event/source.

For a new event such as a spoiler livestream, register a global quarantine entry until a human-reviewed release decision changes it. Do not infer safety from an event's entry count or from a search result being indexed.

## Progress and edition model

completedUnit must be a stable, server-resolved reading unit for the selected immutable edition. Do not compare raw chapter labels across editions. Both the trusted reader snapshot and every work-scoped source must carry an editionId. A missing or mismatched edition is denied, even when workId and unit ordinal match. The catalog must map edition-specific chapter/section identifiers to a canonical ordered boundary. If that mapping is absent or ambiguous, deny access.

Global sources do not carry a work-edition scope, but still require an authenticated reader snapshot and explicit cross-work permission.

## Important limitations

This module is a pure policy primitive, not a complete security boundary. Production composition must:
- obtain reader identity, work, edition and progress from trusted services;
- load quarantine state from a protected registry;
- apply the decision to every retrieval path, cache, reranker, citation resolver, and generated summary;
- preserve source lineage through chunking, summarization, and embeddings;
- revalidate authorization immediately before answer publication;
- keep database access behind restricted roles and RLS.

The module deliberately does not claim that a private EPUB has been imported. Catalog metadata and source bytes are separate capabilities. Do not upload copyrighted book text; retain only permitted metadata, reading structure, and original supported summaries.
