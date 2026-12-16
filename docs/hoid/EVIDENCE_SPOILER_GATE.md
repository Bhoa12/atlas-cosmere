# Hoid evidence spoiler gate

This branch introduces a provider-neutral, metadata-only authorization primitive.
It is deliberately independent of the model, HTTP gateway, database and EPUB parser.

## Contract

An evidence record has a stable `id` and one or more `sourceUnits`. Each
source unit identifies a work, an edition and a 1-based chapter ordinal.
Reader progress is keyed by work and contains the exact edition plus the
highest chapter completed.

Authorization succeeds only when **every** source unit is valid, belongs to
the reader's edition, and is at or before that work's recorded progress.
Unknown, malformed, missing or edition-mismatched data denies access.

## Security properties

- Cross-book evidence is checked against progress for every referenced work.
- The model provider never decides what the reader may see.
- The gate accepts identifiers and chapter ordinals only; never pass book text.
- The caller must obtain progress from an authenticated server-side store.
- Re-check progress immediately before publishing a generated answer to avoid
  time-of-check/time-of-use errors.
- This primitive is necessary but not sufficient: semantic claim review,
  source provenance, authorization of summaries, and atomic publication remain
  separate required controls.

## Verification

Run with Node.js 22 or newer:

```sh
node --test src/hoid/security/evidence-spoiler-gate.test.mjs
```

The tests cover exact-boundary access, future chapters, missing progress,
edition mismatch, cross-work dependencies and malformed evidence metadata.
