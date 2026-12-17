# Security decision audit ledger

The audit ledger records authorization outcomes without storing generated prose, EPUB passages, prompts, embeddings, or provider payloads.

## Receipt fields

Each receipt binds a request ID, decision, policy version, server progress revision, evidence references, external attestation references, timestamp, previous digest, and its own SHA-256 digest. Unknown fields are rejected, so narrative text cannot be smuggled into this record.

## Append contract

The writer first snapshots the outer argument envelope and caller input through own data-property descriptors, rejecting accessors before reading any field. It then validates every identifier, decision, timestamp, and reference list. Invalid input is rejected before the ledger head is read. It then reads a trusted ledger head, hashes the canonical JSON payload through an injected SHA-256 port, and calls `appendIfHeadMatches`. The storage adapter MUST implement this operation as a durable transaction / compare-and-swap. A stale head returns a conflict; the writer does not retry blindly.

## Trust boundaries

- Authentication and progress retrieval remain server responsibilities.
- The digest implementation is injected; no provider SDK is imported.
- The storage adapter must enforce access control, durability, unique event IDs, and atomic head advancement.
- A hash chain is tamper-evident only when heads/checkpoints are protected independently; hashes alone do not prove truth or prevent privileged rewriting.
- This module records policy decisions; it does not prove semantic entailment, detect omitted evidence, classify spoiler content, or authorize publication.

## Data minimization

Only opaque IDs, revisions, policy identifiers, decisions, timestamps, and digests are retained. Never pass narrative text, prompts, answers, EPUB bytes, excerpts, or embeddings to this API.

## Test

Run with Node.js 22:

```sh
node --test src/hoid/audit/security-decision-record.test.mjs
```
