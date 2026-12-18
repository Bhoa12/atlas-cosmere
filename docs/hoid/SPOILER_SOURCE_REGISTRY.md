# Hoid spoiler-source registry

This registry classifies provenance and spoiler exposure independently from factual trust. A source may be official and accurate while still being unsafe for a reader at a particular point in the Cosmere.

## Required rules

- Missing or unknown classification is fail-closed: treat the source as `critical` and do not use it in a reader-facing answer.
- `author_qa`, `unpublished_draft`, and `fan_reference` never become private-book evidence merely because they discuss canon.
- `official_sample` is bounded to the exact sample units verified by its manifest; the rest of the publication remains unavailable.
- `publisher_announcement` may establish publication metadata, not narrative facts beyond its explicitly spoiler-safe description.
- `development_material` is never treated as published canon.
- A source with a spoiler boundary may be used only when the reader's verified progress and the source's immutable manifest prove the requested scope is permitted.
- Global author Q&A or event transcripts have no implicit reader-progress boundary and require explicit opt-in before any potentially revealing discussion.

## Risk guidance

| Risk | Default treatment |
|---|---|
| unknown | Block |
| low | Metadata-only unless scope is proven |
| medium | Require unit-level scope check |
| high | Block unless explicitly requested and progress allows |
| critical | Block by default; explicit opt-in plus independent scope check |

Risk is not a substitute for authorization. Even a low-risk source cannot override the reader's book/chapter progress, and a high-risk source cannot be made safe merely by a model prompt.

## 18 December 2026 editorial observation

Dragonsteel's 14 December 2026 Nexus recap confirms the commercial Tor edition of *The Fires of December* is available and that the first eight audiobook chapters are offered as a sample. The sample must be represented as a bounded `official_sample`, not as proof that a user's private EPUB is present.

The same recap announces a Mistborn adaptation partner. This is publisher/author announcement metadata, not narrative evidence. Dragonsteel's official Hoid's Travails page describes *The Fires of December* as a standalone Cosmere novel. Keep this external title outside the user's 24-source private catalogue until a separately authorized file is actually ingested.

Dragonsteel Nexus Arcanum transcripts contain author Q&A and potentially revealing material. Classify them as `author_qa`, high or critical risk, with no implicit progress scope. Do not silently import their contents into answers for readers who have not opted in.

## Validation

Validate records against `schemas/spoiler-source-record.schema.json`, then apply a semantic policy check. JSON Schema alone cannot prove publisher authenticity, canon status, or compatibility with a reader's progress.
