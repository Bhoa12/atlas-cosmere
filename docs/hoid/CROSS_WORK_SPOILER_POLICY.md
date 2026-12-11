# Cross-work spoiler policy

## Purpose

This policy evaluates the reading dependencies of answer claims across works.
It is a deterministic authorization layer, not a semantic spoiler detector and
not a source of Cosmere canon. It never infers chapter order or narrative facts.

## Contract

Each reviewed claim supplies a non-empty `requires` list. Every requirement
identifies a work, edition, manifest version and chapter. The reader supplies
one explicit progress scope per work. All dependencies must fit within the
corresponding scope; mismatched editions/manifests, absent scopes and future
chapters are denied.

A claim depending on more than one work additionally requires an explicit,
complete relation approval for that claim, listing exactly the work IDs used.
An unknown or incomplete relation is denied.

## Security properties

- Fail closed on missing, malformed, duplicate or unreviewed data.
- No implicit permission transfers between works.
- No assumption that finishing one novel authorizes another.
- No implicit cross-work chronology or canon graph.
- Caller must obtain progress from trusted storage and recheck it atomically
  at publication time; this module alone cannot prevent a TOCTOU race.
- Semantic review must inspect the actual answer text and be authenticated by
  a separate trusted adapter. This module does not claim that a reviewer is
  correct or independent.

## Execution

```sh
node --test src/hoid/core/crossWorkSpoilerPolicy.test.cjs
```

All test fixtures are synthetic identifiers and contain no protected text.
