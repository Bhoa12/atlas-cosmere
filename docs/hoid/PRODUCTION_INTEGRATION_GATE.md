# Hoid production integration gate

## Scope

This document is the release gate for integrating the existing Hoid proposals. It does not authorize merging any proposal, change application behavior, or ingest private EPUB text.

## Integration order

1. **Trusted identity and progress** — derive reader identity, work, edition, completed unit, and monotonic progress revision from server-side authenticated state. Ignore or reject client-supplied authorization fields.
2. **Source registry and lineage** — load versioned source metadata from trusted storage; reject unknown, pending, quarantined, cyclic, or unverifiable ancestry before retrieval.
3. **Reader-specific authorization** — evaluate every evidence item against the same immutable progress snapshot and edition mapping. Any uncertainty denies the whole answer.
4. **Retrieval** — retrieve only authorized evidence IDs. The retrieval adapter must not be able to widen the authorized set.
5. **Provider boundary** — send bounded context to a provider-neutral adapter. Treat provider output as untrusted structured data; it cannot choose sources, alter progress, or grant spoiler permissions.
6. **Claim and evidence validation** — require every factual claim to cite authorized evidence and pass a separate support verifier. Unsupported claims are removed or the answer is withheld.
7. **Final release gate** — re-read the progress revision immediately before publication. If it changed, discard the generated answer and restart authorization. Publish answer, citations, revision, and audit record atomically.
8. **Client contract** — expose only the minimal request shape. The client never submits reader identity, progress, edition authority, evidence IDs, provider choice, or spoiler consent as trusted facts.

## Non-negotiable invariants

- Fail closed on missing, stale, malformed, conflicting, or unavailable security state.
- A chapter is unlocked only after the trusted progress service records it as completed; merely opening a chapter does not unlock it.
- Work-level and Cosmere-wide sources require explicit scope and completion policy; never infer completion from an absent progress record.
- Source lineage quarantine is transitive. Mirrors, paraphrases, summaries, transcripts, and embeddings inherit the strictest ancestor disposition.
- Spoiler authorization, source reliability, canon status, and semantic support are independent checks.
- No local canned narrative fallback when the backend, provider, verifier, or source registry is unavailable.
- Never store or publish copyrighted EPUB passages or full-text embeddings. Store bibliographic metadata, structural reading units, source identifiers, and original evidence-grounded summaries only.
- Private EPUBs are catalog declarations until their actual bytes are available and integrity-checked in the execution environment.

## Required integration tests

- A reader at unit N cannot retrieve evidence mapped to N+1, another edition, or another work.
- Opening but not completing N+1 does not unlock it.
- A source with a quarantined ancestor remains blocked through arbitrarily deep derivative chains.
- Unknown ancestry, stale registry version, cyclic ancestry, or unavailable registry blocks retrieval.
- Provider output containing invented evidence IDs, changed progress, or unsupported claims is rejected.
- A progress revision change between generation and publication causes a full retry or safe refusal.
- Concurrent progress updates are monotonic and use optimistic concurrency; stale writes cannot roll progress backward.
- Provider timeout, malformed JSON, verifier timeout, database timeout, and citation mismatch never trigger an unverified fallback.
- Client-supplied reader identity, progress, evidence IDs, provider name, or spoiler flags are rejected or ignored.
- Audit records contain decision IDs, revisions, source IDs, and hashes, but no protected book text.

## Release evidence required

A proposal is not production-ready merely because its isolated unit workflow passes. Before release, attach:

- A green end-to-end workflow on the integrated branch.
- PostgreSQL integration tests against a real ephemeral database, including concurrent updates and transaction rollback.
- API contract tests from the mobile client through the authenticated backend.
- Adversarial spoiler tests covering direct, transitive, cross-work, cross-edition, and stale-progress cases.
- A dependency and secret scan.
- A documented rollback procedure and feature flag.
- A verified inventory of available EPUB files and their metadata-only import report.

## Current limitation

The repository's app package is an Expo/React Native client with no production backend dependency or authenticated API deployment configured in its package manifest. The existing Hoid proposals are separate open pull requests. This gate intentionally does not claim that they are integrated or that PostgreSQL, private EPUB ingestion, or production authentication are operational.
