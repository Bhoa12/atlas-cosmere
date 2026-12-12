# Hoid baseline audit — 2026-12-12

## Verified repository state

The default branch inspected for this work is `main`, at
`0bc019f1f98906f24aac7ebc3a9f658e42022f94`.

The tracked tree at that commit contains the Expo application and
`src/screens/HoidScreen.tsx`, but no `src/hoid/core` implementation. The
current chat screen sends requests directly from the React Native client to
`https://api.openai.com/v1/chat/completions`, selects a fixed model, and places
the user-entered API key in a client-side Authorization header.

## Risks to address before production

1. **Provider coupling:** the screen directly implements the OpenAI Chat
   Completions HTTP contract. Move this behind a server-side provider adapter
   and an application-owned request/response contract.
2. **Client-held credentials:** a mobile client cannot provide a trustworthy
   secret boundary. Prefer a server-side secret store and authenticated
   application session; never embed a shared provider key in the app.
3. **Prompt-only spoiler protection:** the current system prompt lists completed
   books and instructs the model not to spoil. A prompt is not an authorization
   boundary. Enforce progress constraints in deterministic code before model
   context construction and again before publication.
4. **Coarse progress model:** the screen currently derives a comma-separated
   list from boolean `librosLeidos`. It cannot express edition, manifest
   revision, or chapter-level progress.
5. **Heuristic local fallback:** keyword branches are not evidence-backed and
   may disclose canon independently of the user's actual reading frontier.
   Replace them with abstention or a catalog-backed local response path.

## Migration sequence

- Keep the existing Expo UI as a client; do not put retrieval, provider secrets,
  or spoiler policy in the screen.
- Introduce a versioned reading-context contract keyed by stable work ID,
  edition ID, manifest revision, and completed chapter.
- Build a private-source ingestion pipeline that stores structural metadata
  and derived original summaries, not redistributed EPUB text.
- Require a trusted narrative-dependency frontier for every answer claim.
- Apply the deterministic gate in this PR, then bind its inputs to a signed,
  versioned catalog and exact claim/evidence bundle.
- Add semantic support checking and a final progress recheck before publication.

## Scope of this audit

This document records only repository facts visible in the inspected `main`
tree and recommendations derived from them. It does not claim that private
EPUBs were available or ingested. No narrative passages or copyrighted book
text are included.
