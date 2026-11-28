# Hoid reader research preferences

## Purpose

Hoid may remember a small reader-facing research profile between sessions.
The profile records only:

- the reader's explicitly selected topic taxonomy IDs;
- the last successfully completed investigation domain and topic;
- the selected explanation depth (`brief`, `detailed`, or `comparative`);
- the selected work/scope intent when it remains bound to the exact progress
  revision and fingerprint.

It never stores the subject label, question text, answer prose, aliases,
citations, evidence IDs, EPUB locators, chapter text, provider payloads, or
runtime trust markers.

## Progress and chapter boundary

Book-specific intent is bound to the exact progress revision and fingerprint.
The fingerprint is derived from the validated cursor projection, whose cursor
semantics are exclusive: if chapter N is currently open, only chapter N-1 is
considered completed. Explicit whole-work completion is required to authorize
the entire work.

When progress changes, restoration drops the reading focus, answer scope, and
last investigation domain/topic. It may retain only topic interests and
explanation depth. The application rebuilds chapter context from the current
validated cursor; it never restores a stored chapter watermark as authority.

## Explanation depth

Explanation depth is a deterministic presentation budget applied after
evidence authorization. It cannot add claims, sources, works, chapters, or
evidence. The preference is therefore safe to preserve across progress changes.

Older recovery checkpoints without `explanationDepth` remain valid and
default to `detailed`. The v1 digest remains byte-compatible when the field is
absent; when present, the field is included in the digest.

## Reader decisions

Changing explanation depth invalidates an in-flight recovery decision before
the selected preference is updated. The same applies to a new question, a
reading-focus change, a scope change, or a topic-interest change.

Restoration always requires explicit user confirmation. A restored research
domain/topic is a suggestion about the shape of the next investigation, not a
subject selection, evidence grant, query dispatch, or spoiler authorization.

## Provider and copyright boundary

The profile is stored only through the local recovery store port. No AI or
recommendation provider receives it as a hidden prompt or memory payload.
Private EPUB sources remain a metadata/structure catalogue; no full text or
unverified narrative summary is copied into the profile.
