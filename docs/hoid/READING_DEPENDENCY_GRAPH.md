# Reading Dependency Graph Contract

## Purpose

Represent explicit, versioned prerequisites between reading units. The graph is independent of publication order, chronology, AI provider, and narrative interpretation.

## Node identity

Each node binds a unit to all four scope dimensions:

- `workId`
- `editionId`
- `manifestRevision`
- `unitId`

A node ID is a graph-local stable identifier. Duplicate IDs and duplicate reading scopes are rejected.

## Edge semantics

An edge `from -> to` means: evidence at `from` requires the reader to be authorized for `to` as well. This direction is deliberately explicit and must not be inferred from publication chronology.

The graph rejects unknown endpoints, duplicate edges, self-edges, and cycles. Cycles are invalid because they make prerequisite closure ambiguous.

## Authorization

`authorizeReadingEvidence` computes the transitive dependency closure and requires an exact grant for every node in that closure. Missing grants fail closed. Grants are exact to work, edition, manifest revision, and unit. Duplicate grants are rejected.

This is a deterministic policy primitive, not a semantic spoiler detector. The graph must be curated from verified evidence; it must never be populated from model guesses or marketing copy.

## Versioning and provenance

The caller supplies `graphId` and immutable `revision`. Production integration must persist the graph revision with each authorization decision and record provenance for every edge (source, confidence, reviewer, and verification date) in the upstream registry. Those provenance fields are intentionally not accepted by this minimal execution contract until their schema is separately reviewed.

## Security boundary

Inputs must be plain records with exact keys and data properties. Arrays must be dense and bounded. No getters are invoked. The module does not read EPUB bytes, extract prose, call an AI provider, or persist user progress.

## Limitations

A valid DAG does not prove that its edges are narratively complete. Until a verified dependency registry exists, callers should use an empty/unknown dependency state as a deny condition rather than assuming no dependencies. The module is not yet wired into the answer pipeline.
