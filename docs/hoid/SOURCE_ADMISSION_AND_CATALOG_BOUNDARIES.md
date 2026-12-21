# Hoid source admission and catalogue boundaries

## Purpose

This policy prevents a source from entering ordinary retrieval merely because it
is publicly discoverable or mentions a Cosmere work. Admission is a bibliographic
boundary, not a reader spoiler authorization decision.

## Declared private catalogue

The registry contains 24 bibliographic entries: 17 entries from the supplied
Cosmere EPUB index and seven Roshar entries (five main novels, *Danzante del Filo*,
and *Esquirla del amanecer*). The five Stormlight novels are represented by
stable sequence IDs because the supplied catalogue statement did not provide
their individual display titles.

The registry records metadata only. It does not claim that the EPUB files,
chapter structure, page locations, or narrative passages are currently mounted
or indexed in the runtime.

## Admission requirements

A source is admitted only when all conditions hold:

1. Its exact `workId` exists in `PRIVATE_WORK_CATALOG`.
2. Its `catalogRevision` equals the active revision.
3. Its scope is exactly `single_work`.
4. Its provenance is `metadata_verified` or `structure_verified`.
5. It contains no narrative payload.
6. Its input is a plain record containing only enumerable own data properties
   from the exact allowlist. Symbol keys, non-enumerable keys, accessors, and
   unexpected properties are rejected without invoking getters.

Any missing, unknown, cross-work, malformed, or unexpected field fails closed.
The policy does not infer a work from a title, URL, publisher, or model output.

## Separation from spoiler authorization

Admission does not make content visible to a reader. Retrieval must still apply
the reader's authenticated work, edition, chapter/progress revision, source
authorization, quarantine registry, and evidence snapshot. Cross-work material
must be separately classified and must never inherit access from one completed
book.

## Copyright and source handling

The private EPUBs must not be copied into source control. Store only permitted
bibliographic metadata, structural reading anchors, and original summaries
supported by accessible source material. Do not store or upload full protected
book text. If a passage or chapter structure is unavailable in the runtime,
mark it unavailable; do not fabricate citations, chapter numbers, or summaries.

## External and newly discovered works

A newly published work, including *The Fires of December*, remains outside this
private catalogue until explicitly added through a reviewed catalogue revision.
Public availability is not authorization. A source spanning multiple works,
or whose scope is unknown, is rejected by this admission policy.
