# Hoid client security boundary

## Finding on the current main branch

The current `src/screens/HoidScreen.tsx` stores a provider API key in React state and calls the OpenAI Chat Completions endpoint directly from the mobile client. It also derives authorization context from the local `librosLeidos` map and has a local fallback that answers without documentary evidence. These controls are not enforceable spoiler boundaries: client state and prompts are untrusted, and provider credentials embedded in a client can be extracted.

## Decision

The mobile client must call only Hoid's authenticated backend. Provider credentials, reader identity, progress, edition identifiers, evidence identifiers and spoiler decisions must never be accepted from the client request body. The backend derives identity from a verified session and loads progress from trusted persistence.

`src/hoid/client/answerApi.cjs` is a provider-neutral transport adapter. It accepts an injected session-token supplier and fetch implementation, sends only `question` and an opaque `requestId`, disables caching, and accepts only a `published` response envelope.

## Migration constraints

- Do not wire this adapter into the existing screen until an authenticated backend endpoint and session lifecycle are deployed.
- Remove the client-side provider-key field and direct provider calls in a separately reviewed UI migration.
- A local demo mode must be visibly labelled and must not present unsupported narrative claims as sourced answers.
- The backend must revalidate per-work progress and evidence authorization immediately before atomic publication.
- HTTPS is mandatory outside isolated tests.

## Validation

Run `node --test src/hoid/client/answerApi.test.cjs`. These tests validate the client boundary only; they do not certify backend, spoiler classification, evidence entailment or database transactions.
