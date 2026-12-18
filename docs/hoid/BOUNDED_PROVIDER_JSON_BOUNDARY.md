# Bounded provider JSON boundary

## Purpose

Provider SDK responses are untrusted. Do not pass SDK objects, class instances, accessors, or live JavaScript objects directly to Hoid's structural validators. The transport adapter must serialize the provider response to JSON text, enforce a byte limit, and decode it in the trusted server process.

## Contract

`parseProviderJson(text, maxBytes?)` accepts only a string containing a JSON object. The default limit is 64 KiB; callers may choose a positive integer up to 1 MiB. The parser measures UTF-8 bytes before parsing, rejects malformed JSON and non-object roots, enforces a maximum nesting depth of 64, and recursively freezes the parsed data-only value.

Failure codes are stable: `INVALID_INPUT`, `EMPTY_INPUT`, `RESPONSE_TOO_LARGE`, `INVALID_JSON`, `INVALID_ROOT`, and `JSON_TOO_DEEP`.

## Required call order

1. Receive provider response in the provider adapter.
2. Serialize only the provider's intended response payload to JSON text.
3. Call `parseProviderJson` with a bounded limit.
4. On failure, abstain; do not retry by passing the original SDK object downstream.
5. Pass the frozen parsed value to `validateExplanationEnvelope`.
6. Supply server-authorized evidence IDs as a separate server-owned argument.
7. Run semantic entailment and chapter-level spoiler authorization before publication.

This parser does not prove semantic truth, detect duplicate JSON member names, classify spoilers, or authorize evidence. Downstream schema validation remains mandatory. JSON.parse semantics apply to duplicate object keys (the last value wins); if duplicate-key rejection is required, replace the decoder with a vetted streaming JSON parser that exposes duplicate members.

## Verification

```sh
node --test src/hoid/runtime/parse-provider-json.test.mjs
```

No EPUB content, passages, embeddings, or narrative summaries belong in this boundary.
