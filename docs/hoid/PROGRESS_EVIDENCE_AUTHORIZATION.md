# Progress-based evidence authorization

This gate is a conservative structural policy, not a semantic spoiler detector.

## Contract
- `workId` identifies the same work/edition namespace on both progress and evidence.
- `chapterOrdinal` is a zero-based ordinal from a verified reading manifest, not a parsed chapter label.
- Evidence at the current chapter is allowed; later chapters are denied.
- Missing, malformed, or cross-work positions are denied.

## Deliberate limitations
This version does not authorize cross-book references, interludes, appendices, or composite passages. Those require an explicit, reviewed chronology model. A chapter ordinal alone cannot detect spoilers embedded in an otherwise earlier passage; the generated-draft semantic safety check remains mandatory.

No EPUB content is read or copied by this module. The caller must supply verified progress and evidence metadata. Passing this gate does not establish factual support or prove that a passage was consulted.
