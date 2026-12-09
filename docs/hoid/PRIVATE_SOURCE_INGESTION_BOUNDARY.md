# Hoid IA: boundary for private-source ingestion

## Status

This repository currently exposes only a minimal README on `main`; no Hoid implementation, test runner, EPUB assets, or verified source manifest was available during this run. This document is a design contract, not evidence that private books were inspected.

## Source states

Every catalog entry must have one of these states:

- `declared`: supplied by the user as bibliographic metadata.
- `verified`: a local file was opened and its container metadata and reading order were checked.
- `indexed`: a local parser produced stable, edition-scoped locators.
- `retrievable`: a query can return a source-backed evidence record with a valid locator.

State transitions are explicit and monotonic only within a particular file fingerprint. Replacing a file or changing its fingerprint invalidates downstream verification and indexes.

## Privacy boundary

EPUB bytes and extracted prose remain local. The repository may contain only user-approved bibliographic metadata, opaque local asset identifiers, parser/version metadata, structural locators, and original summaries whose provenance is recorded. Never commit extracted chapters, passages, embeddings derived from full text, or private files.

## Evidence contract

A retrievable evidence record must carry:

- stable work ID, edition/file fingerprint, and manifest revision;
- chapter/section locator and normalized reading ordinal;
- local source identifier and parser version;
- an integrity status and a provenance link to the local record.

Missing or conflicting fields make the record unavailable, not eligible by best effort. A locator is not proof that its content was semantically checked for spoilers.

## Spoiler authorization

Authorization is deny-by-default and happens before generation and again before publication. It must compare evidence against the reader's verified progress in the same work and edition. Cross-work chronology is not inferred from publication order or shared-universe membership; it requires an explicitly reviewed reading-order manifest. Unknown chronology blocks the evidence.

The final answer is checked as a whole, not only sentence-by-sentence or evidence-by-evidence. A spoiler classifier is a defense-in-depth signal, not a substitute for source boundaries. If the classifier, progress snapshot, or source verification is unavailable, the system must abstain or provide a clearly limited answer based only on already-authorized material.

## Provider boundary

Core policy accepts and returns typed domain records. Provider adapters may generate candidate text but cannot authorize evidence, change progress, or publish. The application orchestrator owns the sequence: resolve progress snapshot -> retrieve -> authorize -> generate -> validate claims and spoilers -> recheck snapshot -> publish.

## Acceptance checks for the first executable slice

1. Unknown, stale, or mismatched edition/manifest evidence is denied.
2. Evidence beyond the verified chapter is denied.
3. No source bytes or extracted prose appear in logs, fixtures, or repository commits.
4. Provider output cannot add evidence IDs or modify the authorization result.
5. A changed progress revision between generation and publication causes a recheck and blocks unsafe output.
6. Tests use synthetic metadata and original fixture text only.
7. When no retrievable evidence exists, the response states that the passage could not be verified and does not invent a citation.

## Catalog seed

Use the user's supplied bibliography as declared catalog metadata only. It includes the 17 listed entries from `cosmere.epub` and seven Roshar EPUBs (five main novels, `Danzante del Filo`, and `Esquirla del amanecer`). The five Roshar novel titles, editions, chapter maps, and actual file availability remain unverified here. Do not mark any entry verified or retrievable until local inspection succeeds.
