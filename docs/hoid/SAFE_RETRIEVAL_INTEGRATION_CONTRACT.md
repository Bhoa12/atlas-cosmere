# Hoid — Safe Retrieval Integration Contract

Status: architecture proposal and executable contract specification. This document does not claim that private EPUBs have been ingested.

## Purpose

Define one fail-closed boundary between chapter-scoped retrieval, per-work authorization receipts, cross-work authorization, claim validation, semantic spoiler review, and publication. Keep the model provider replaceable and non-authoritative.

## Canonical request

A request MUST carry a requestId, a versioned reading session, one or more work identifiers (each with editionId, manifestRevision, and completedChapterOrdinal), a question, and a response mode (explanation, comparison, or recommendation).

Unknown work, edition, chapter, or manifest revisions cause abstention. Progress is scoped independently per work.

## Evidence contract

Each evidence record contains evidenceId, workId, editionId, manifestRevision, chapterOrdinal, sourceDocumentId, sourceRevision, and optionally a content digest and locator.

The retrieval adapter MUST filter before text is passed to a model. Evidence without a resolvable chapter is ineligible. Future-chapter evidence is never sent to generation.

## Authorization sequence

1. Validate and snapshot untrusted JSON at every adapter boundary.
2. Resolve the canonical work, edition, and manifest from the catalogue.
3. Retrieve only evidence at or before the reader's completed chapter for that work.
4. Create a receipt bound to requestId, sessionRevision, workId, editionId, manifestRevision, progressRevision, and evidence IDs.
5. For cross-work questions, require one valid receipt per requested work; progress in one work never authorizes another.
6. Bind every factual claim to receipt evidence.
7. Run semantic support and spoiler-dependency review. Citation membership alone is not proof of entailment or spoiler safety.
8. Publish only if the reading-session revision and all receipt revisions still match atomically.

Any missing, stale, malformed, ambiguous, or failed check yields abstention. Partial publication is forbidden.

## Provider port

The provider receives a bounded prompt assembled only from authorized evidence and returns a structured draft containing answer segments, claim IDs, evidence IDs, and uncertainty classification. It receives no tool execution or publication authority.

Provider adapters must not access the source catalogue or private EPUB storage directly. Timeouts, malformed output, or provider errors fail closed.

## Semantic spoiler policy

Classify each claim as directly supported, inference, unsupported, or spoiler-risk. Inferences must be labelled and supported by currently authorized evidence. Cross-work relationships require evidence and authorization from every implicated work. If spoiler risk cannot be resolved conservatively, omit the claim or abstain without hinting at the hidden event.

## Transactional publication

The publisher performs a compare-and-swap on the session revision and receipt revisions in the same transaction that stores the answer. A stale revision invalidates the entire draft. The provider cannot call this operation.

## Privacy and copyright

Treat the supplied Cosmere bibliography as a source catalogue, not as evidence that file bytes are currently accessible. Store bibliographic metadata, chapter structure, locators, digests, and original summaries only when grounded in accessible source material. Do not commit full EPUB text or substantial copyrighted extracts. Keep source files private and outside Git.

## Required integration tests

- Single-work retrieval excludes the next chapter.
- Unknown chapter or manifest causes abstention.
- Cross-work request without one receipt is rejected.
- Progress in work A never grants access to work B.
- Claim referencing evidence outside its receipt is rejected.
- Unsupported claim cannot be presented as fact.
- Ambiguous spoiler dependency causes abstention.
- Session revision changed during generation prevents publication.
- Provider timeout or malformed output prevents publication.
- No provider adapter can invoke publication.
- No EPUB text or source payload is written to the repository.

## Acceptance gate

Do not mark the vertical slice complete until these tests run in CI against the integrated implementation and a transactional publisher. Unit tests for individual contracts are necessary but insufficient.
