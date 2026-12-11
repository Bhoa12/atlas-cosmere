# Hoid reading authorization policy

## Purpose

This module is the canonical, provider-independent policy boundary for chapter-scoped evidence. It does not retrieve EPUB content, infer chapter order, generate summaries, or judge narrative meaning. Those responsibilities belong to separate adapters and evaluators.

## Inputs

A reader progress snapshot binds exactly one work, edition, manifest revision, progress revision, and highest completed chapter ordinal. Evidence must carry a stable evidence ID and the same work/edition/manifest identity plus a positive chapter ordinal.

The ordinal must come from a verified edition-specific manifest. Never derive it from a model response, display chapter label, filename, or guessed table of contents.

## Cross-work access

Access to another work is denied unless the caller supplies an explicit grant for that exact work and edition. Each grant carries its own manifest revision, progress revision, and completed ordinal. Progress in one book never implies progress in another.

## Failure behavior

Malformed objects, unknown fields, missing identifiers, stale manifest revisions, and future chapter ordinals are denied. Invalid progress is a contract error. The module does not silently repair data.

## Important limits

This is a deterministic authorization filter, not a semantic spoiler detector. A later-chapter fact repeated in an earlier chapter, a cross-book implication, or an inference assembled from individually permitted evidence requires a separate semantic review stage. The final response must remain unpublished if that review is unavailable or inconclusive.

## Privacy and copyright

Store bibliographic metadata, verified navigation structure, locators, and original summaries only where supported by accessible source material. Do not commit private EPUB bytes or substantial copyrighted passages. A catalog entry is not proof that its source file was inspected.

## Test

Run:

`node --test src/hoid/core/readingPolicy.test.cjs`

No runtime provider or database dependency is required.
