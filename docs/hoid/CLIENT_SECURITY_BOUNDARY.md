# Hoid client security boundary

## Finding from the current main branch

The current `src/screens/HoidScreen.tsx` stores a provider API key in React state and calls the OpenAI Chat Completions endpoint directly from the mobile client. It also derives authorization context from the local `librosLeidos` map and has a local fallback that answers without documentary evidence. These are not enforceable spoiler controls: client state and system prompts are user-controlled/untrusted, and a provider secret embedded in a client can be extracted.

## Decision

The mobile client must call only Hoid's authenticated backend. Provider credentials, reader identity, progress, edition identifiers, evidence identifiers and spoiler decisions must never be accepted from the client request body. The backend derives identity from the verified session and loads progress from trusted persistence.

`src/hoid/client/answerApi.cjs` is a provider-neutral transport adapter. It accepts an injected session-token supplier and fetch implementation, sends only `question` and an opaque `requestId`, disables caching, and accepts only a `published` response envelope.

## Migration constraints

- Do not wire this adapter into the existing screen until a real authenticated backend endpoint is deployed and session issuance/refresh is implemented.
- Remove the client-side provider-key field and direct provider calls in a separately reviewed UI migration.
- A local demo mode must be visibly labelled and must not present unsupported narrative claims as sourced answers.
- The backend must revalidate per-work progress and evidence authorization immediately before atomic publication.
- HTTPS is mandatory outside isolated tests.

## Validation

Run:

```bash
node --test src/hoid/client/answerApi.test.cjs
```

These tests validate the client boundary only. They do not prove that the backend, spoiler classifier, evidence entailment checker or database transaction is production-ready.
