# Hoid: safe reading recommendations

## Contract

`evaluateReadingRecommendations` is a deterministic metadata-only eligibility gate. It does not use a model provider, read narrative text, infer canon chronology, or claim that a suggested order is universally correct.

Each candidate must have a stable work and edition ID, a display title, an explicit positive `catalogRank`, lifecycle state `available`, and a complete list of chapter-scoped prerequisites. The rank belongs to an explicitly selected reading-order profile; it is not derived from publication dates or crossovers.

A candidate is eligible only when every prerequisite has a matching reader-progress record for the exact edition and the recorded frontier is at or beyond the required chapter. Missing prerequisites, unknown editions, or insufficient progress withhold the candidate. A candidate already started is not recommended as a new work. Edition mismatches are never interpreted as unread state.

## Spoiler boundary

The output contains catalog metadata and a generic reason code only. It must not include plot summaries, character identities, event descriptions, or rationale text generated from future chapters. A later explanation step must pass its own evidence authorization gate before adding narrative context.

Malformed records and accessor-backed properties are rejected without invoking getters. The function returns no partial recommendation list when the catalog input itself is malformed.

## Provider independence

This module has no network, storage, model SDK, or provider dependency. Ranking and prerequisite data are injected by the catalog/profile layer. Provider-generated recommendations may explain an eligible item only after this gate and the normal evidence authorization pipeline.

## Validation

Run:

```sh
node --test src/hoid/recommendations/recommend-reading.test.mjs
```

All fixtures are synthetic metadata; no private EPUB content or copyrighted narrative text is included.
