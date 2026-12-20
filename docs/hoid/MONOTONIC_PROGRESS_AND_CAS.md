# Monotonic reader progress and atomic compare-and-swap

## Purpose

Hoid must not accept stale, replayed, cross-reader, cross-work, or cross-edition
progress updates. A progress snapshot is scoped to one authenticated reader,
one canonical work, and one immutable EPUB edition.

## Transition contract

`validateProgressTransition(current, next)` requires:

- the same `subjectId`, `workId`, and `editionId`;
- an unchanged `unitCount` for the immutable edition;
- `next.version === current.version + 1`;
- a newly rotated opaque `revision` token;
- `next.completedUnit >= current.completedUnit`;
- all counters to be safe non-negative integers and the completed unit not to
  exceed the edition's unit count.

Unknown properties and accessor properties are rejected. The contract never
accepts a client-provided spoiler override or edition alias.

## Persistence requirement

This pure validator is not a concurrency lock. The storage adapter MUST use an
atomic compare-and-swap, conceptually:

```sql
UPDATE reader_progress
SET completed_unit = :next_unit,
    version = :next_version,
    revision = :next_revision
WHERE subject_id = :subject_id
  AND work_id = :work_id
  AND edition_id = :edition_id
  AND version = :expected_version;
```

The adapter must require exactly one affected row. Zero rows means the snapshot
was stale or concurrently changed; the caller must reload trusted progress and
re-evaluate authorization. Never retry by silently replacing the expected
version.

A progress reset is not an ordinary transition. It requires a separate,
audited administrative operation with explicit reason and actor identity.

## Spoiler-safety integration

Every answer transaction should bind its evidence authorization and final
release check to the same trusted progress version/revision. If the stored
version changes between retrieval and release, discard the generated answer
and restart against the latest trusted snapshot.

## Boundaries

This module validates transitions only. It does not authenticate a reader,
read EPUB content, authorize source retrieval, implement PostgreSQL RLS, or
publish answers. Those remain separate ports and policies.
