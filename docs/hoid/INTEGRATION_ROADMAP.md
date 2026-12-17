# Hoid IA — integration roadmap and consolidation gates

## Purpose

This document is the integration plan for Hoid's spoiler-safe answer path. It is intentionally metadata-only. It contains no private EPUB bytes, excerpts, embeddings, plot summaries, or inferred chapter relationships.

## Current repository observation

The repository has multiple open draft pull requests covering overlapping Hoid concerns: source provenance, EPUB structure and archive preflight, reading-frontier policy, dependency graphs, claim/evidence validation, provider isolation, semantic review, response orchestration, and atomic publication.

These proposals are not equivalent to deployed functionality. An open PR is not part of `main`; a green unit workflow proves only the tested contract, not production integration. In particular, do not report the private bibliography as ingested unless the original bytes have been located, hashed, parsed, and the resulting edition-bound manifest independently verified.

The current response-authorization proposal (#720) describes a fail-closed orchestration boundary, but its own validation notes state that CI has not yet been observed. Treat it as a draft until its exact head commit has a passing run and its dependencies are integrated.

## Canonical runtime sequence

1. **Authenticated identity and progress** — resolve reader identity and per-work progress from a server-authoritative session. Client state is never an authorization source.
2. **Source lifecycle and edition identity** — require located bytes, cryptographic digest, parser/version metadata, and a verified manifest. A declared bibliography entry is not an ingested source.
3. **Bounded EPUB ingestion** — parse ZIP and XML in a resource-limited worker; verify local/central headers, offsets, CRC, decompression limits, exact `mimetype` bytes, and reject external entities/resources.
4. **Reading manifest** — assign stable unit IDs to front matter, chapters, interludes, appendices, and navigation landmarks. Bind every ID to a source digest and manifest revision.
5. **Evidence registry** — store opaque locators and provenance metadata, not copied book text. Resolve evidence only for the exact reader, work, edition, manifest revision, and completed unit range.
6. **Dependency closure** — compute the transitive set of explicitly curated prerequisites. Unknown edges, cycles, ambiguous revisions, or missing grants deny the operation. Publication order and assumed chronology are not substitutes for curated narrative dependencies.
7. **Claim construction and review** — every factual, interpretive, or recommendation claim must cite authorized evidence. A semantic reviewer must assess entailment and direct/indirect spoiler risk; structural validation alone cannot prove either.
8. **Provider isolation** — send the provider only a detached, bounded snapshot of already-authorized context. The provider has no authority over identity, progress, evidence admission, review, or publication.
9. **Progress revalidation and atomic release** — reread the authoritative progress revision after generation/review and publish all claims in one transaction using compare-and-swap/idempotency. Any revision drift or ambiguous commit result means abstain.

## Consolidation policy for open proposals

Avoid creating another implementation of a capability that already has an open proposal. Before adding code:

- Search open PRs by capability and inspect their head/base relationship.
- Select one canonical contract per boundary.
- Keep dependent changes stacked only when the dependency is real and documented.
- Prefer a focused integration PR that composes accepted contracts over another parallel policy module.
- Do not retarget, rewrite, merge, or close existing proposals as part of autonomous work.
- Do not claim a contract is integrated until its code is present on the target branch and the complete relevant test suite passes there.

## Required acceptance gates

### Source integrity
- Synthetic EPUB fixtures cover valid and adversarial ZIP/XML inputs.
- CRC, offsets, local/central headers, path normalization, decompression limits, XML entity handling, and external resource rejection are tested.
- The parser emits metadata and locators only; no full protected prose is committed.

### Spoiler safety
- Progress is server-authenticated and scoped by reader + work + edition + manifest revision.
- Every claim has a complete evidence set and a complete dependency closure.
- Unknown or uncertain spoiler risk fails closed.
- Reviewer decisions are authenticated and bound to the exact claim/evidence digest.
- Progress is revalidated immediately before atomic publication.

### Runtime and provider independence
- Provider adapters implement a narrow port and cannot mutate trusted state.
- Provider errors, timeouts, malformed output, or missing evidence produce abstention.
- No client-side API key, client-controlled reading progress, or hard-coded narrative fallback is permitted.
- Integration tests exercise the full lifecycle, including concurrency and publication failure.

## Private bibliography handling

The supplied catalogue comprises the 17 titles listed for `cosmere.epub` and seven Roshar EPUB sources (five main novels, *Danzante del Filo*, and *Esquirla del amanecer*). This is a user-declared catalogue only. It must not be represented as located, parsed, verified, or indexed until those states are established from the actual files.

Store only source identifiers, edition metadata, cryptographic hashes, structural manifests, and original evidence-backed summaries. Never commit full book text or reproduce protected passages.

## Next implementation priority

Do not add another standalone spoiler policy. First validate and consolidate the existing response, claim/evidence, dependency, semantic-review, source-provenance, and atomic-release proposals. Then implement a single end-to-end conformance harness with synthetic fixtures and explicit adapter fakes. This reduces policy drift and makes it possible to prove that no provider call or publication occurs after any authorization failure.
