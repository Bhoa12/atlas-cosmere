# Hoid reading-progress contract

## Purpose

This contract defines the trusted reading position used by spoiler authorization. It is provider-neutral and contains no story text. The spoiler scope guard is a necessary gate, not a source-authenticity or factual-entailment check.

## Canonical position

A position is the tuple:

- `workId`: stable identifier for one work (not a display title or series name).
- `editionId`: identifier for the reader's selected edition.
- `manifestRevision`: immutable revision of the trusted reading structure.
- `unitOrdinal`: non-negative, safe integer assigned by that manifest.

The ordinal is a manifest-defined reading order, not a chapter number parsed from prose. Chapter labels can repeat, be absent, or be non-numeric; they must resolve through the selected work/edition manifest to a unit ordinal before authorization. Never compare chapter labels lexically or numerically across works.

## Resolution rules

1. Resolve the user's progress against exactly one work and edition.
2. Resolve a requested chapter/section through that same manifest.
3. If a label is ambiguous, missing, or belongs to another edition, return an unresolved-progress result and do not retrieve or disclose plot evidence.
4. Only the trusted manifest may assign ordinals. Retrieval providers may return candidate locators but cannot set or raise reader progress.
5. A changed manifest revision invalidates old coordinates until they are explicitly remapped.
6. Treat progress as a ceiling: evidence at or before the ceiling may pass this gate; evidence after it is denied.
7. Revalidate the progress revision immediately before publication. A stale snapshot requires regeneration or abstention.

## Cross-work and series-wide spoilers

Same-work ordinal comparison is insufficient for series-wide questions. Cross-work evidence requires a separate, explicit dependency policy that maps each evidence unit to the prerequisite reading units it may reveal. If that graph or its version is absent, uncertain, or incomplete, fail closed for cross-work evidence. Do not infer publication order, chronology, or prerequisite status from titles.

## Response behavior

Keep unresolved progress distinct from inaccessible sources, unsupported claims, and policy-blocked evidence. The user-facing response may ask for a chapter clarification or explain that the source is unavailable, but must not disclose the protected fact or hint at its content.

## Required synthetic tests

- Duplicate chapter labels in different works resolve independently.
- Non-numeric labels resolve only through the manifest.
- Ambiguous labels produce no retrieval authorization.
- A manifest revision change invalidates prior coordinates.
- Evidence after the ceiling is denied, including the boundary's next unit.
- Cross-work evidence is denied without a versioned prerequisite policy.
- Progress changing before publication invalidates the response.
- Provider-supplied progress/ordinal values cannot override the trusted manifest.

## Explicit non-goals

This contract does not parse EPUBs, establish copyright permissions, prove source authenticity, determine whether a claim follows from evidence, or guarantee complete spoiler detection in generated language.
