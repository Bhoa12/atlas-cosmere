# External source adjudication — 18 December 2026

This record captures public-source metadata observed on 2026-12-18. It is not a content import, canon encyclopedia entry, or authorization to use narrative material in reader-facing answers.

## Decision model

Keep four independent dimensions; never collapse them into one trust score:

1. **Provenance** — who published the source and whether the origin was verified.
2. **Publication state** — published, sample-only, announced, unpublished, or unknown.
3. **Canon/development status** — canon publication, commentary, or development material.
4. **Reader authorization** — whether the exact source scope is permitted by the reader's edition-bound progress and explicit consent.

An official source can be accurate and still be spoiler-unsafe. An officially published work is not automatically part of the user's private catalogue. A sample authorizes only the exact sampled units, never the whole work.

## Observed public records

### The Fires of December — commercial publication metadata

- Source kind: `published_book`
- Publication status: `published`
- Canon status: `canon` (publication-level classification only; do not infer plot facts)
- Spoiler risk: `medium`
- Scope: title/publication metadata only unless an edition manifest and exact reader frontier are independently verified.
- Catalogue decision: **external candidate; do not add to the user's 24 private EPUB entries**.
- Evidence: Dragonsteel's 14 December 2026 Nexus recap says the Tor edition is available and offers the first eight audiobook chapters as a free sample.
- Sample rule: represent the audiobook sample as a separate `official_sample` record with `publicationStatus=sample_only`, high or medium risk, and an exact sample boundary. Do not infer the EPUB's chapter mapping from an audiobook sample.

Official source: https://www.dragonsteelbooks.com/blogs/the-cognitive-realm/dsnx-news

### Dragonsteel Nexus 2026 author Q&A

- Source kind: `author_qa`
- Publication status: `published` (transcript availability only)
- Canon status: `secondary_commentary`
- Spoiler risk: `critical`
- Scope: no implicit book/chapter boundary; global Cosmere discussion.
- Decision: block from ordinary progress-aware retrieval. Permit discussion only after explicit, request-scoped spoiler opt-in, and never treat an answer as private-book evidence.

Source: https://wob.coppermind.net/events/557-dragonsteel-nexus-2026/

### Mistborn adaptation announcement

- Source kind: `publisher_announcement`
- Publication status: `announced`
- Canon status: `secondary_commentary`
- Spoiler risk: `low` for production metadata only
- Scope: adaptation/production facts only; no narrative evidence.
- Decision: may support a clearly labelled entertainment-industry update, not answers about plot, characters, magic, or book chronology.

Official source: https://www.dragonsteelbooks.com/blogs/the-cognitive-realm/dsnx-news

## Fail-closed adjudication rules

- Missing provenance, digest, publication state, canon status, or spoiler risk means deny.
- A source with no immutable content snapshot must not be used for detailed factual claims.
- URL-level classification is insufficient when a page contains mixed content. Split it into independently classified sections or block it.
- A source's risk label never grants permission. Apply reader consent and edition/manifest/unit authorization separately.
- A sample boundary must be established from its own manifest. Never translate audiobook chapter numbers into EPUB unit IDs without an explicit verified mapping.
- Author Q&A, event transcripts, community threads, and unpublished/development material default to blocked for ordinary answers.
- Do not persist narrative extracts, full-text passages, embeddings, or copyrighted chapter content in this registry. Store only source metadata, hashes, classifications, and bounded scope identifiers.

## Operational note

The private catalogue remains the 24 declared works from `cosmere.epub` and the seven declared Roshar EPUB works described in the project brief. No private EPUB bytes were available to this adjudication, so none of those entries is promoted to `available` or `verified`.

This document is a dated observation. Re-check public sources before relying on time-sensitive publication, sample, event, or adaptation status.
