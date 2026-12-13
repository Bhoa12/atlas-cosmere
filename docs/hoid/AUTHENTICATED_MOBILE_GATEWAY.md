# Hoid authenticated mobile gateway

## Verified current mobile risk

The current `src/screens/HoidScreen.tsx` sends requests directly from the Expo client to the OpenAI Chat Completions endpoint using a key entered into UI state. It builds spoiler policy from `librosLeidos` boolean flags and does not send chapter-level progress. The fallback path also contains hard-coded Cosmere assertions. The current `CosmereContext.tsx` seeds demo values for `tfe` and `twok` and sample chapter positions. These client values are presentation/demo state, not an authoritative disclosure frontier.

A mobile application cannot safely hold a shared provider secret. Prompt instructions and client-owned reading flags are not security controls.

## New provider-neutral gateway

`src/hoid/client/answerGateway.mjs` defines an injectable mobile boundary:

- Requires an HTTPS server endpoint.
- Obtains a short-lived access token from an injected authenticated-session adapter.
- Sends only the reader's question; it does not submit client book flags or chapter claims as authorization.
- Accepts only a server response marked `published`, with an answer ID and policy version.
- Converts network, HTTP, parsing, missing-session and malformed-response failures into a stable abstention.
- Does not know which model provider the server uses.

The server must derive reader identity from the verified session, load authoritative per-work progress, retrieve verified source evidence, run claim-level factual and spoiler checks, revalidate progress and publish atomically. It must not trust a reader ID, progress ceiling, evidence ID or policy decision supplied by the mobile client or model.

## Response contract

A successful response has this shape:

```json
{
  "status": "published",
  "answerId": "server-generated-id",
  "text": "approved answer",
  "policyVersion": "versioned-policy-id"
}
```

Drafts, partial answers, unverified model output and unknown statuses are never rendered by this gateway.

## Integration status and limits

This PR adds the client gateway contract and Node built-in tests. It deliberately does not wire the existing screen to a non-existent server or invent an authentication provider. Until a real authenticated Hoid API and session adapter are deployed, the existing direct-provider screen remains a known production blocker and must not be treated as spoiler-safe.

The client gateway tests use synthetic responses. They do not prove server authentication, source ingestion, semantic spoiler detection, database transactions or end-to-end safety.

## Source privacy

The declared Cosmere/Roshar bibliography is catalog metadata only. No private EPUB bytes, extracted prose, chapter counts, summaries or narrative facts are included.
