# Evidence authorization against reader progress

This module is a provider-neutral, structural policy gate. It permits an evidence
item only when its work and edition match the reader's progress snapshot, its
source and locator have already been verified, its chapter ordinal is not later
than the last completed chapter, and it was retrieved against the same progress
revision.

## Contract

- Progress is scoped to one work and one edition.
- Chapter ordinals are positive, edition-specific reading-order positions.
- `lastCompletedOrdinal` is zero before the first completed chapter.
- A progress revision changes whenever the reader updates progress.
- Evidence retrieved against an older revision is rejected.
- Unknown, malformed, cross-work, cross-edition, or unverified inputs fail closed.

## Security boundary

This gate does **not** prove that an evidence passage is semantically spoiler-free.
It cannot authorize cross-book references, inter-book chronology, character
identity reveals, foreshadowing, or information embedded in generated prose.
A production answer pipeline must additionally:

1. retrieve only from locally verified source material;
2. apply a semantic spoiler classifier to evidence and generated output;
3. validate factual claims against provenance-bearing evidence;
4. re-read the progress revision immediately before publication; and
5. abstain when any stage is unavailable or uncertain.

The EPUB files, extracted chapter text, and private summaries must remain outside
the repository. This module contains no book content and has no provider dependency.

## Running tests

`node --test src/hoid/policy/evidenceProgressGate.test.cjs`
