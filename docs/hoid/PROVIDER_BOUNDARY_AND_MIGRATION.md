# Hoid provider boundary and safe migration

## Current implementation observed on `main`

`src/screens/HoidScreen.tsx` currently owns conversation state, provider configuration, the HTTP request to OpenAI Chat Completions, prompt construction, and a local fallback. The provider model is hard-coded (`gpt-4o-mini`), and the API key is held in screen state and sent directly from the mobile client. The spoiler prompt is built from `librosLeidos`, while the local fallback contains fixed lore responses.

This coupling makes provider replacement, deterministic testing, and fail-closed spoiler enforcement difficult. A prompt instruction alone is not an authorization boundary.

## Target boundary

Keep the UI responsible only for collecting the question and displaying a typed result. Put orchestration behind provider-neutral ports:

- `ReadingProgressPort`: returns a canonical work/edition/manifest/chapter position; unknown or ambiguous progress is an explicit denial.
- `EvidenceRetrieverPort`: returns evidence records with stable IDs, source/edition/manifest identity, structural locator, and verification state. It must not receive authority to change reader progress.
- `SpoilerPolicyPort`: authorizes each evidence record against the resolved progress and explicit cross-work dependency policy; unknown dependencies deny.
- `AnswerProviderPort`: accepts only the already-filtered evidence bundle and returns claims with evidence IDs, or an abstention. Provider output is untrusted.
- `AnswerValidator`: rejects claims with missing/unknown evidence IDs, checks current progress again immediately before display, and returns a safe abstention on mismatch.

The ports should use domain types and contain no SDK-specific request/response types. Provider adapters belong in an infrastructure layer and are replaceable without changing policy.

## Security and privacy decisions

1. Do not ship a durable provider secret in the mobile application. Use a controlled server-side adapter or user-supplied short-lived credential flow with explicit disclosure; never log credentials.
2. Never send source text to a provider until the evidence has passed provenance and spoiler authorization. Send only the minimum excerpts needed.
3. Treat prompts, retrieved documents, and provider responses as untrusted data; none may override policy.
4. A provider failure, malformed response, missing evidence, unknown work relationship, or changed progress must produce abstention, not a lore fallback.
5. Keep private EPUB bytes and full copyrighted text out of Git, logs, telemetry, and provider payloads unless the user has explicitly authorized a lawful, narrowly scoped use. Store metadata, structural locators, and original summaries only.
6. Do not label a source “verified” merely because it is catalogued or parsed. Track catalog, file access, parsing, evidence verification, and spoiler authorization separately.

## Incremental migration

1. Extract the current UI's provider call behind an `AnswerProviderPort`, preserving behavior only in a clearly marked non-authoritative development adapter.
2. Remove direct API-key handling from the screen and establish a secure credential boundary before enabling hosted calls.
3. Introduce canonical progress and evidence contracts; keep legacy `librosLeidos` as a UI preference only, not a chapter-level authorization signal.
4. Route all responses through evidence authorization and claim validation. Remove the hard-coded lore fallback because it can disclose facts without checking source scope.
5. Add deterministic unit tests for ports, policy, malformed provider output, progress changes during generation, and cross-work dependencies; add integration tests with a fake provider.
6. Enable a provider only after tests and a privacy review pass.

## Acceptance criteria

- The screen imports no provider SDK and contains no provider URL, model identifier, or secret.
- No factual answer is displayed without validated evidence IDs.
- Missing/ambiguous progress or unknown cross-work dependency yields abstention.
- Provider adapters can be swapped with the same contract tests.
- No EPUB text or credentials are committed or logged.
- CI executes the safety tests and reports results for the exact PR head.

This document is an architecture/migration note, not a claim that the target boundary is implemented. No private EPUB content was accessed or copied.
