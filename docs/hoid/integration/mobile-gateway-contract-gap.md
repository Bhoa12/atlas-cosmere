# Mobile gateway contract gap

## Audited proposals

This harness pins three separate, open proposals to the exact heads reviewed on 2026-12-25:

- PR #683, `261e519603b4539a43278acfa460171d46bf0a00`: legacy screen fails closed and abstains.
- PR #638, `bcb661b57537499cd85e37fed434fa201a6466a5`: injectable gateway; sends `{ question }`; obtains a token through an injected `getAccessToken`; accepts `{ status: "published", answerId, text, policyVersion }`.
- PR #759, `79dc26e5b769ed2bbe89a97a36a106092c8600d9`: screen-wired candidate; sends `{ message }`; reads endpoint/token from global runtime values; accepts `{ answer, citations, progressRevision, spoilerAuthorization }`.

These proposals are not merged and none is imported or executed by this harness.

## Findings

1. PR #683 is a safe temporary abstention, not a gateway client.
2. PR #638 and #759 have incompatible request bodies, token acquisition contracts, and response envelopes.
3. PR #759's global token value is not itself proof of a verified session adapter. Its `spoilerAuthorization` response field is a server assertion, not a cryptographic proof.
4. PR #638's `published` marker is a stronger client release contract, but its endpoint is not implemented by that client proposal.
5. The inspected `main` branch has no authenticated Hoid backend or session provider. No deployed `POST /v1/hoid/answers` implementation was found in the audited open proposals.

## Required integration

Choose one canonical client contract and wire the screen only to an injected, trusted session adapter. The server must derive reader identity from the verified token, load authoritative work/edition/chapter progress, resolve only declared and ingested catalogue sources, issue scoped evidence grants, run non-streaming provider-neutral generation, verify claim/evidence entailment and spoiler scope, revalidate all revisions, and publish transactionally. The client must render only a server-confirmed committed publication.

The endpoint must not accept client reader IDs, progress claims, evidence handles, model/provider choices, or spoiler flags. A client response marker is defense in depth, not the authorization boundary.

## Scope and limitations

This is a static contract harness over pinned PR snapshots. It does not import unmerged branches, prove runtime behavior, authenticate users, call a provider, inspect EPUB bytes, or exercise a server endpoint or PostgreSQL. Passing CI means only that the recorded contract mismatches remain detectable.

No Arcanum Q&A, theories, transcripts, excerpts, summaries, embeddings, or future-project details are included. External Q&A and all derivatives remain globally quarantined. The declared Cosmere and seven Roshar EPUBs remain catalogue metadata only until bytes are actually accessible and ingested.
