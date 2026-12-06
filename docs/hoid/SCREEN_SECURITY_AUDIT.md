# Hoid screen security audit and migration gates

## Scope

This audit is based on the current `src/screens/HoidScreen.tsx` on `main`. It is a code-level assessment, not a claim that the proposed safeguards are implemented.

## Verified current behavior

- The screen stores a provider API key in component state and sends it from the mobile client in an Authorization header.
- The request sends a prompt that describes read books as a comma-separated list derived from `librosLeidos`.
- The provider response is displayed directly when the expected response shape exists; there is no local evidence/progress authorization step in this path.
- If the cloud call fails or is not configured, a local fallback emits hard-coded lore responses and uses a `setTimeout`.
- The visible progress representation is a list of book keys; this file does not establish a canonical chapter/section cursor.

## Required migration order

1. **Progress contract:** replace book-only keys with a trusted per-work checkpoint (work, edition, manifest revision, completed unit). Unknown or ambiguous progress must yield no plot-bearing answer.
2. **Evidence boundary:** retrieve only source-backed evidence with stable locators and provenance. Catalogue membership or an EPUB filename is not evidence access.
3. **Host-owned spoiler decision:** authorize every evidence item before it reaches a provider. Unknown cross-work dependencies fail closed.
4. **Provider port:** keep provider credentials and calls behind a trusted server boundary; the mobile client must not hold provider secrets.
5. **Claim validation:** require answer claims to reference authorized evidence; reject unsupported claims rather than relying on prompt instructions.
6. **Publication freshness:** re-check the progress/policy revision immediately before rendering; discard cancelled or stale provider results.
7. **Fallback parity:** remove or route hard-coded lore responses through the same evidence and spoiler policy. A fallback must not be a bypass.

## Acceptance gates

- Tests cover unknown book/chapter, edition or manifest mismatch, later-unit evidence, cross-work dependency unknown, provider error, cancellation, stale progress, and empty verified claims.
- Tests use synthetic IDs and no copyrighted passage text.
- A response is publishable only if all factual claims have validated evidence and the progress snapshot remains current.
- API credentials are absent from client bundle, logs, and persisted client state.
- The EPUB catalogue remains metadata-only until actual source access and processing are separately verified.

## Non-goals

This document does not implement the migration, inspect private EPUB contents, or certify end-to-end spoiler safety. It does not assert that a backend currently exists.
