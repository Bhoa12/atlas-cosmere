# Hoid IA Run 490 — Source-bounded spoiler authorization

## Purpose

Define the trust boundary between the supplied Cosmere bibliography, reader progress, editorial knowledge, and generated explanations. This is a contract, not evidence that private EPUB passages are available or indexed.

## Source catalog

The catalog supplied by the user is metadata only:

- `cosmere.epub`: El Imperio Final; El Pozo de la Ascensión; El Héroe de las Eras; Aleación de ley; Sombras de identidad; Brazales de Duelo; El metal perdido; El aliento de los dioses; Elantris; Arena blanca vols. 1–3; Trenza del mar Esmeralda; Yumi y el pintor de pesadillas; El Hombre Iluminado; Islas de la ascuaoscura; Arcanum ilimitado.
- Roshar EPUBs: five principal novels, Danzante del Filo, and Esquirla del amanecer.

Do not infer chapter boundaries, passages, plot facts, edition identity, or availability from this list. Runtime source records must be established by inspecting accessible files and their reading structure.

## Required source record

A trusted ingestion process should produce a minimal record per source edition:

- stable work and edition identifiers;
- source-file fingerprint (never the raw path in client-visible data);
- verified table-of-contents entries and stable reading locators;
- extraction/inspection status and parser version;
- provenance for every original editorial summary;
- explicit availability state: `verified`, `unavailable`, or `invalid`.

Only verified records may support passage-grounded claims or navigation. A title in the catalog is not proof that its contents are accessible.

## Progress model

Represent progress as a reader-owned, edition-specific position, not a provider-supplied chapter number. A position is usable only when its work, edition, TOC revision, and locator resolve against the trusted reader manifest.

Unknown, ambiguous, stale, or cross-edition progress must reduce access (fail closed). Do not silently map chapter numbers between editions.

## Spoiler authorization

For each candidate claim or explanation:

1. Require provenance to an accessible source or an approved original summary.
2. Determine the earliest verified reading position at which the information is available.
3. Compare it against the reader's completed position in the same edition and work.
4. Reject if provenance or ordering is unknown, or if any required source exceeds progress.
5. Apply the same rule to recommendation titles, examples, entity names, follow-up questions, citations, and generated summaries—not only the main answer.

Cross-work facts require an explicit policy for the full source set. A later work must not be treated as safe merely because the user completed an earlier related book.

## Provider boundary

Providers may return candidate text and opaque candidate identifiers only. They must not set source provenance, spoiler clearance, progress, edition, trusted locators, or authorization revisions. A deterministic host-side policy must derive those values from verified editorial/source records.

## Response contract

Every factual narrative unit should carry internal provenance and an allowed reading boundary. Before display, the host filters units against current progress. If filtering leaves no supported answer, return a concise abstention or ask the reader to select a work/position; never fill gaps from model memory while implying source verification.

Client-visible output must omit private paths, full passages, internal evidence identifiers, and unverified locators. Telemetry must not contain EPUB text or spoiler-bearing claims.

## Required tests

- Catalog entry exists but source file is unavailable: no passage claim and no navigation.
- TOC/locator is ambiguous or changes revision: deny.
- Progress belongs to another edition: deny.
- Claim has missing or later provenance: filter/abstain.
- Spoiler appears only in a title, example, or recommendation label: filter it too.
- Provider attempts to assert its own clearance or locator: ignore/reject.
- Mixed-source answer contains one unsafe unit: remove that unit; do not leak it through a summary.
- Revalidation after progress or manifest change invalidates prior output.
- No raw EPUB passage or filesystem path appears in logs or UI payloads.

## Non-goals and status

This document does not ingest EPUBs, create plot summaries, or certify any source passage. It does not enable navigation. Implementation must follow only after source availability and reader-progress contracts are verified, with tests against synthetic fixtures first.
