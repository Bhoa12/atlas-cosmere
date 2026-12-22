# Hoid source provenance and spoiler quarantine policy

Status: proposed contract for the Hoid source-admission boundary.

## Purpose

Hoid must distinguish a source being publicly discoverable from that source being
authorized for retrieval. Search visibility, publication date, and user familiarity
do not grant permission to use a source in an answer.

This policy governs source metadata and retrieval eligibility. It does not import,
reproduce, or summarize copyrighted passages.

## Source record

Every admitted source is represented by a versioned metadata record:

- `source_id`: stable opaque identifier.
- `source_kind`: `private_edition`, `publisher_metadata`, `author_event`,
  `interview`, `community_reference`, or `other`.
- `canonical_uri`: canonical public URI when one exists; otherwise null.
- `observed_at`: timestamp when Hoid's source monitor observed the record.
- `published_at`: source publication/event date, when known.
- `work_ids`: explicit work scope; an empty list means no work-level authorization.
- `spoiler_scope`: `none`, `work_specific`, `cross_work`, or `unknown`.
- `spoiler_level`: `metadata_only`, `minor`, `major`, `full`, or `unknown`.
- `admission_state`: `declared`, `quarantined`, `metadata_only`,
  `review_required`, `approved`, or `rejected`.
- `lineage_ids`: source IDs from which this record was derived.
- `policy_version`: immutable version of the classification policy.

Unknown or missing spoiler scope/level must fail closed to `review_required`.
A public URL is not an evidence grant.

## Quarantine rules

1. A source explicitly identified as containing full-Cosmere spoilers is
   `quarantined` with `cross_work` scope.
2. Every derivative (transcript, summary, excerpt, embedding, answer cache,
   generated note, or search index record) inherits the most restrictive
   quarantine of all its ancestors.
3. A work-specific source cannot be widened to cross-work access merely because
   it appears in a cross-work event archive. Classification is attached to each
   source record and its lineage.
4. Unknown scope, unclear chronology, or missing provenance blocks retrieval.
5. Removing a quarantine requires an auditable human policy decision; model
   output cannot clear it.
6. Quarantined records must be excluded before retrieval, not merely hidden
   after generation.
7. User progress grants access to approved evidence only. It never grants access
   to quarantined sources.

## Retrieval authorization

A retrieval grant must bind all of the following:

- authenticated reader ID;
- exact work and edition IDs;
- progress revision for each required work;
- maximum completed reading unit per work;
- source IDs and their approved spoiler scopes;
- catalogue revision and policy version.

The retrieval adapter returns opaque evidence handles with source lineage and
reading-unit bounds. The model must not receive source records outside this
grant. Every generated claim must cite granted evidence handles, and an
independent verifier must check semantic support.

Before publication, the publisher must atomically compare the current progress,
catalogue, and policy revisions with those in the grant. Any mismatch denies
publication and requires a fresh authorization pass.

## Current public-source watch snapshot

The monitor may record public event metadata without ingesting event answers.
The 2026 Arcanum event index currently lists:

- YouTube Spoiler Stream 8 — 18 December 2026 — 3 entries.
- Dragonsteel Nexus 2026 — 3 December 2026 — 106 entries.
- Fires of December Annotations — 18 September 2026 — 4 entries.

These counts are observation metadata only and are not a claim that the event
content has been reviewed or admitted. The birthday spoiler stream is classified
as cross-work/full-spoiler material and must remain quarantined. Dragonsteel
Nexus material requires per-entry classification; the event archive must not be
treated as a single safe source.

The current user-authorized private bibliography remains the declared catalogue.
Newly released works or public event material are not added automatically.

## Private EPUB boundary

The declared private Cosmere and Roshar EPUBs may supply bibliographic metadata
and reading structure only after the actual files are available to a trusted
importer. Until then, their records remain `declared` / `not_imported`.
Do not infer chapter numbering, passage content, summaries, or evidence from
titles alone.

The importer must retain edition identity, normalized reading-unit IDs,
source hashes, and import timestamps. It must not upload full protected text
to Git or public services. Derived summaries must be original, bounded to
authorized reading units, and traceable to source metadata and evidence IDs.

## Required tests

- A quarantined cross-work source is excluded before retrieval.
- A derivative inherits quarantine from a quarantined ancestor.
- A source with unknown spoiler scope is denied.
- A work-specific approved source cannot satisfy a cross-work evidence grant.
- A policy-version change invalidates an in-flight answer.
- A catalogue or progress revision change blocks publication.
- A public event listing can be stored as metadata without importing its
  spoiler-bearing entries.
- A declared-but-not-imported EPUB cannot produce chapter-level evidence.

## Non-goals

This document does not claim that public-source ingestion, private EPUB import,
production retrieval, PostgreSQL transactions, or semantic verification have
been deployed. It defines the admission and authorization contract to be
implemented and tested against the existing provider-neutral orchestrator.
