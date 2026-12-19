# Source lineage quarantine

## Purpose
Prevent a quarantined Cosmere source from re-entering retrieval through copied transcripts, summaries, mirrors, reposts, or derivative community pages.

## Contract
Each source metadata record contains:
- `disposition`: `approved`, `pending`, or `quarantined`
- `derivedFrom`: an explicit array of parent source IDs

A source is eligible only when it and every transitive ancestor are approved. Unknown parents, malformed lineage, cycles, pending review, and quarantined ancestors deny access. The policy is deliberately fail-closed.

## Security boundary
This module evaluates metadata only. It does not ingest copyrighted text, create embeddings, or establish that a source is canon. Approval means only that the source passed its own editorial and spoiler review. Canon status, factual reliability, and reader-specific spoiler authorization remain separate gates.

## Required integration
Run lineage evaluation before source retrieval, then apply work/chapter spoiler authorization and evidence integrity checks. Never allow a provider to add source IDs or alter lineage decisions. Persist source IDs and parent links in trusted storage with immutable audit history.

## Known limitation
The in-memory registry is a pure policy reference. Production must load authenticated, versioned registry records and verify their integrity server-side.
