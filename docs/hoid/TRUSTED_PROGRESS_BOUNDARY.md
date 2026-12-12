# Trusted progress boundary

## Purpose

This module defines a provider-neutral, fail-closed boundary between reader progress and narrative disclosure. It is a contract and policy primitive, not a persistence service or an authentication implementation.

## Envelope

A version-1 envelope contains a reader identifier, monotonic revision, issue timestamp, non-empty work progress list, and signature. Each work entry is keyed by the exact tuple `workId + editionId + manifestRevision` and carries `completedThroughChapter`.

## Trust model

The caller must inject `verifySignature(snapshot)`. Without a verifier, or when it does not return literal `true`, the envelope is rejected. Production verification must use a server-held signing key and canonical serialization; never accept a signature or progress value supplied only by the mobile client. The test verifier is synthetic and is not cryptography.

This module does not claim that a well-formed envelope is authentic by itself. It also does not persist revisions. The service integrating it must authenticate the reader, reject revision rollback, and re-check the latest revision immediately before publishing an answer.

## Disclosure

Every answerable claim must provide a non-empty, editorially reviewed frontier. All dependencies must match an exact work, edition and manifest and be reached by the snapshot. Unknown works, edition drift, manifest drift, missing frontiers and stale revisions fail closed. No LLM/provider may create or weaken the frontier.

## Commands

```bash
node --test src/hoid/contracts/trustedProgress.test.cjs
```

All fixtures are synthetic. No EPUB body text, plot summaries or unverified chapter counts are included.
