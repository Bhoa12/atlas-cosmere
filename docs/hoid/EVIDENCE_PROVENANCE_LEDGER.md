# Evidence provenance ledger

## Purpose

Maintain an auditable, metadata-only chain from a generated claim to a source,
edition, manifest revision, chapter identifier, and stable locator. This layer
does not ingest or publish copyrighted passage text.

## Contract

A ledger is scoped to one `workId`, `editionId`, and `manifestRevision`.
Each evidence record has a unique identifier, source identifier and revision,
chapter identifier and ordinal, locator, and SHA-256 digest of the privately
held source material.

Claim bindings may reference only evidence identifiers present in the validated
ledger. Duplicate identifiers, malformed digests, unknown references, empty
sets, and malformed locators fail closed.

## Security boundaries

- A digest supports integrity comparison; it does not prove source authenticity.
- A locator is metadata, not permission to read the referenced passage.
- This module does not authorize chapters, detect spoilers, establish factual
  correctness, or authenticate an EPUB.
- Reading-policy authorization and final transactional progress checks remain
  mandatory before publication.
- Raw EPUB text and extracted passages must remain outside this repository.

## Verification

Run:

```sh
node --test src/hoid/core/evidenceProvenanceLedger.test.cjs
```

The implementation uses CommonJS and Node's built-in test runner, keeping this
server-side contract independent of any LLM or storage provider.
