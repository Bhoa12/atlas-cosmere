# Exact-unit conversation context — Run 455

## Purpose

Run 455 adds a conversation-local context session bound to the exact-unit v3 reading focus. A session is pinned to one explicitly selected work and exposes the visible chapter label, exact ordinal, ambiguity marker and completed prefix for local application use.

The module is provider-neutral. It has no model SDK, network, Expo, SQLite or EPUB dependency. It consumes only the application-facing focus coordinator from Run 454.

## Session lifecycle

1. Create a session with a branded `HoidExactUnitReadingFocusCoordinator` and a known bibliography work ID.
2. Call `refresh()` before preparing a new conversational turn. This reloads durable v3 progress through the focus coordinator.
3. Call `prepareTurn()` only after a ready focus is available. The resulting turn is an in-memory capability branded with a private WeakMap.
4. Call `validateTurn()` before using local conversation context. It rejects a forged turn, a turn from another session, a changed focus generation, a replaced focus snapshot, or an attempted switch to another work.
5. The exact-unit answer host must still independently revalidate live progress, signed evidence, first-safe appearance and unlock dependencies before any answer is presented.

A new refresh invalidates previously prepared turns. Progress-change notifications invalidate the context immediately. The session never chooses a work by array order and never widens a single-work scope to a cross-work scope.

## Context projection

The immutable context contains only the single-work answer scope, bibliography work ID/title, reading status, visible chapter number, exact ordinal, repeated-label ambiguity, completed prefix and manifest coverage. It excludes progress fingerprints/revisions, edition and manifest IDs, cursor objects, unit IDs, EPUB locators, evidence IDs, source text and summaries.

The context is local application metadata. Only its canonical `scope` may be passed to a trusted retrieval/answer boundary. Do not serialize the full context or include it in a provider prompt. The model never receives progress credentials or chapter locators.

## Follow-up and invalidation

A prepared turn is valid only for the session that minted it and while the same focus snapshot remains current. A progress mutation, another focus refresh, session refresh, focus disposal or session disposal invalidates it. The caller must refresh and mint a new turn before dispatching a subsequent question.

The existing `HoidConversationScopeBinding` remains a separate post-answer citation binding for the legacy cursor-v2 flow. This module does not silently adapt v3 focus into that v2 binding; a future integration must use the exact-unit host permit and current v3 snapshot at the presentation boundary.

## Security and source boundaries

The context is descriptive, not an authorization grant. It cannot unlock claims, recommendations, entities or cross-work routes. All claims and recommendations continue through the trusted exact-unit runtime. If focus or progress is ambiguous or unavailable, the session withholds context.

No EPUB, XHTML, novel passage or private source text is read, extracted, copied or uploaded. Tests use synthetic progress fixtures only.
