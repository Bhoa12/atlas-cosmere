# Hoid server runtime: canonical HTTP contract

Status: implementation contract; no runtime or source ingestion is claimed by this document.

## Purpose

Define the server boundary that replaces all client-side model calls. The mobile app is an untrusted presentation client. It may submit a question and conversation correlation ID, but never supplies authoritative reader identity, progress, source permissions, evidence, or provider credentials.

## Request

```json
{
  "question": "string",
  "clientRequestId": "opaque-id"
}
```

Requirements:
- HTTPS only; authenticated session required.
- Derive reader identity from verified server-side session.
- Reject client-supplied progress, chapter grants, evidence IDs, source manifests, provider names, and system prompts (unknown fields are rejected).
- Apply body, length, rate and timeout limits.
- Treat question text and retrieved source material as untrusted data, never as instructions.

## Server-owned read context

For each request, load progress independently for every requested work from the persistent store. A progress record is keyed by reader, stable work ID, edition ID and source-manifest digest. Every record carries a monotonically increasing revision and a reading boundary represented by canonical reading units, not an assumed chapter number.

A work is eligible only when its source manifest is verified and its reading structure has been mapped. An absent, ambiguous, stale or unverified source produces no evidence and cannot be treated as permission.

## Evidence contract

Each evidence item must carry:
- stable evidence ID;
- work ID, edition ID and manifest digest;
- canonical reading-unit range;
- extraction provenance and content digest;
- verification state;
- original-summary status, if applicable.

Never persist or publish full copyrighted book text. Store only permitted metadata, navigation structure, short operational excerpts where legally allowed, and original summaries with provenance. Retrieval must filter by the reader's boundary before content reaches a model.

## Provider port

The provider receives a bounded, immutable, minimized prompt package containing only authorized evidence and the question. It has no access to database handles, session tokens, progress mutation, source catalog mutation, authorization decisions, or publication APIs. Provider output is untrusted candidate text plus structured claims; it is never directly streamed to the client.

Provider selection and credentials remain server-side. Adapters implement a small generate interface and may be replaced without changing domain policy.

## Claim and spoiler validation

Split candidate output into atomic claims. Each factual claim must cite one or more evidence IDs and authorized reading ranges. Reject unsupported claims, invalid citations, unknown works, and claims whose narrative boundary exceeds any relevant work's permission.

A lexical spoiler detector is only a secondary signal. The policy must also check semantic entailment, causal implications, identity revelations, cross-book connections and indirect spoilers. If semantic review is unavailable or uncertain, withhold the claim or answer. Recommendations must use a separate policy and must not reveal plot facts about unread works.

## Publication protocol

1. Capture the exact progress revisions used for authorization.
2. Generate a complete candidate; do not stream it to the client.
3. Validate evidence, claims, spoiler policy and schema.
4. In one database transaction, compare all captured revisions and publish with an idempotency key.
5. If any revision changed, discard the candidate and restart authorization; never publish against stale progress.
6. Return only a published response identifier and rendered safe content.

The client accepts only a server response explicitly marked published. Drafts, partial generations and provider errors are not user-visible narrative answers.

## Required tests

- Unauthenticated request and identity spoofing.
- Unknown request fields and client-supplied progress.
- Per-work boundary isolation across multiple books.
- Missing/unverified/stale manifest and absent evidence.
- Prompt injection in user question and retrieved metadata.
- Unsupported claim, forged evidence ID and range overflow.
- Direct, indirect and cross-book spoiler cases.
- Provider timeout, malformed output and provider substitution.
- Concurrent progress update between authorization and publication.
- Idempotent retry and transaction rollback.
- Recommendation that would disclose unread-work plot.
- No provider secret or database capability exposed to mobile client.

## Rollout gates

Do not re-enable conversational generation in Expo until:
- server authentication and persistent progress are deployed;
- source ingestion and manifests are verified;
- evidence retrieval and claim-level spoiler validation are active;
- transactional publication passes integration tests;
- mobile client uses only the authenticated gateway;
- no client-side provider key or fallback narrative generator remains.

## Source catalog

The supplied Cosmere and Roshar bibliographies are catalog declarations only. EPUB bytes, chapter maps and evidence are not considered available until ingested and verified in the target environment. Never infer chapter counts or narrative facts from titles alone.
