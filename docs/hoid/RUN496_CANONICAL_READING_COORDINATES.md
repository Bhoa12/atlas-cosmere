# Hoid IA Run 496 — Canonical reading coordinates

## Purpose

Define a provider-independent coordinate contract for reader progress and editorial evidence. This document is a design contract, not an implementation or a claim that private EPUB passages have been inspected.

## Coordinate model

A reading coordinate is scoped to an immutable work-edition identifier and a versioned navigation manifest. It contains:

- `workId`: stable catalogue identifier, not a display title.
- `editionId`: stable edition identifier.
- `manifestRevision`: exact navigation-manifest revision.
- `positionId`: stable opaque identifier for a navigable reading unit.
- `ordinal`: non-negative integer assigned by the trusted manifest, used only within that exact manifest revision.

Do not compare ordinals across works, editions, or manifest revisions. Chapter numbers alone are insufficient: editions can differ, and front matter, parts, interludes, appendices, and unnumbered sections may affect ordering.

## Progress snapshot

The trusted reader supplies a snapshot containing the same work, edition, manifest revision, position ID, and ordinal, plus a monotonically increasing progress revision. A progress snapshot is authoritative only when issued by the trusted reader adapter. Provider output, conversation text, imported JSON, and user-editable recommendation payloads cannot establish or advance it.

Completion is represented explicitly as completion of that exact work-edition-manifest tuple; it is not inferred from a missing current position. Unknown, malformed, stale, or mismatched progress is not equivalent to completion.

## Evidence boundary

Each editorial claim carries a source coordinate and provenance record. The spoiler gate may compare claim and reader ordinals only after the host verifies exact equality of work ID, edition ID, and manifest revision and resolves both position IDs against that manifest.

A claim is eligible only when its required position is at or before the trusted reader position, or when the matching work is explicitly complete. Claims with missing provenance, unresolved positions, ambiguous ordering, or stale manifest revisions are rejected.

For multi-source claims, every dependency must independently satisfy availability, provenance, edition, manifest, and progress checks. A safe dependency does not make an unsafe dependency safe.

## Cross-work explanations

There is no global Cosmere chapter counter and no implicit progress transfer between works. An explanation spanning works must be represented as atomic claims, each scoped to its own work-edition coordinate. The host authorizes each claim independently and removes dependent claims when any dependency is blocked. A title, teaser, recommendation rationale, or follow-up prompt is also claim-bearing content and must pass the same gate.

## Fail-closed rules

Reject rather than guess when:
- work or edition identity is missing or ambiguous;
- manifest revisions differ;
- a position ID is absent, duplicated, or does not resolve uniquely;
- progress is stale or not issued by the trusted reader;
- a claim has no source coordinate or editorial provenance;
- ordering requires comparing values from different coordinate scopes.

No fallback to chapter labels, display names, EPUB spine indices, provider-supplied ordinals, or approximate progress is permitted.

## Compatibility and migration

Adapters may map a reader's chapter/section display to canonical position IDs, but that mapping belongs to the trusted manifest adapter and must be versioned. Legacy chapter-only progress is treated as unknown until mapped unambiguously. Migration must not silently increase progress; any uncertain mapping resolves to the earliest defensible position or unknown, never the later one.

## Required tests before implementation is enabled

1. Equal position in the same manifest is allowed.
2. Earlier claim position is allowed; later claim position is denied.
3. Identical ordinals from different works cannot be compared.
4. Edition mismatch and manifest revision mismatch deny.
5. A changed manifest invalidates old progress and evidence.
6. Unknown or malformed position IDs deny.
7. Explicit completion applies only to its exact work/edition/manifest.
8. Chapter labels and spine indices cannot override canonical coordinates.
9. Cross-work claim dependencies are independently gated.
10. Spoiler-bearing titles and recommendation rationales are gated.
11. A stale progress revision cannot authorize content after reader advancement.
12. Provider-supplied progress fields are ignored.

## Privacy and source handling

The private EPUB catalogue is metadata-only unless a passage is actually retrievable in the execution environment. This contract does not require copying EPUB text, XHTML, or passage excerpts into the repository. Tests must use synthetic coordinates and synthetic claims. Store only identifiers and minimal provenance metadata; do not log protected passages.

## Status

Design contract only. No runtime behavior is changed by this document. Implementation, tests, and CI validation remain required before enabling production recommendations.
