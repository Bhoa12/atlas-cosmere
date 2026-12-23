# Hoid EPUB ingestion boundary

Status: proposed architecture; not an implementation or an import report.
Date: 2026-12-23.

## Purpose

Define a safe, provider-neutral boundary for importing the user's privately supplied
Cosmere and Roshar EPUBs. The catalogue supplied by the user is the allow-list of
works. A filename, public wiki, publisher page, or model-generated guess cannot
add a work or establish chapter content.

## Inputs and trust

The importer accepts a user-selected local EPUB byte stream and an explicit
catalogue work identifier. It must not fetch books from the network. The file is
untrusted input even when supplied by the owner.

Before parsing:
- enforce configurable compressed and uncompressed size limits;
- cap ZIP entry count, per-entry expansion, compression ratio, and nesting;
- reject path traversal, duplicate normalized paths, symlinks, encrypted entries,
  malformed central directories, and unsupported compression methods;
- reject external entities and all XML external-resource resolution;
- apply CPU, memory, and wall-clock budgets;
- never execute scripts, remote fonts, media, or embedded HTML resources.

A failed check rejects the whole import. No partial catalogue publication.

## Metadata-only extraction

The first importer version extracts only:
- EPUB package identifier when present;
- title, language, creator and publisher metadata;
- spine order and navigation labels;
- stable internal item identifiers and normalized hrefs;
- chapter/reading-unit boundaries and structural headings.

It does not persist XHTML bodies, paragraph text, images, audio, scripts, CSS,
or complete copyrighted passages. Temporary parser buffers must be discarded
after structural extraction. Diagnostics must not log source text.

The importer may create a local structural manifest. It must not create
summaries, embeddings, quotations, or narrative facts. Those are a separate,
explicitly authorized future pipeline requiring chapter-scoped source evidence.

## Stable reading coordinates

A reading unit is identified by:
- catalogue work ID;
- edition fingerprint;
- spine ordinal;
- normalized internal item ID;
- navigation label (display only).

Chapter numbers and headings are not assumed unique or sequential. EPUB page
numbers are not canonical. A user progress marker must bind to the exact edition
fingerprint; progress from another edition is never silently transferred.

The edition fingerprint is computed from a canonicalized structural manifest,
not from copyrighted body text. If the manifest changes, the edition is new and
existing progress requires explicit reconciliation.

## Required contracts

`EpubInputPort.open(workId)` returns a bounded byte stream and trusted owner scope.

`EpubStructureParser.inspect(stream, limits)` returns an untrusted parse result.

`StructuralManifestValidator.validate(result, catalogueEntry)` returns either
a validated metadata-only manifest or a stable rejection code.

`EditionRegistry.compareAndRegister(workId, manifest)` atomically registers
the edition and its reading units without altering progress.

Implementations are replaceable. No ZIP, XML, database, storage, or AI vendor
types may cross these ports.

## Publication and progress invariants

- A manifest is invisible until the entire EPUB passes validation.
- Work identity comes from the user's catalogue selection, not the EPUB title.
- A title mismatch is a quarantine condition, not an automatic remapping.
- Importing a new edition never advances, resets, or guesses reader progress.
- Progress is scoped by reader + work + edition + reading unit.
- Cross-work recommendations may use only already-admitted metadata; narrative
  dependency edges require separately verified evidence and spoiler policy.
- Any source or edition revocation invalidates derived authorization and caches.

## Required tests before implementation is accepted

1. ZIP bomb and expansion-ratio rejection.
2. Entry-count, size, timeout and memory-budget enforcement.
3. Path traversal, duplicate path and symlink rejection.
4. XXE and external-resource resolution disabled.
5. Malformed OPF, NCX and EPUB3 navigation rejection.
6. Reordered spine produces a different edition fingerprint.
7. Body text never appears in manifest, logs, errors or test snapshots.
8. Failed import publishes no partial manifest.
9. New edition does not mutate prior progress.
10. Two concurrent registrations cannot publish conflicting manifests.
11. Catalogue mismatch is quarantined.
12. Parser and storage adapters can be replaced without changing contracts.

## Current availability statement

The private EPUB files are not mounted in the execution environment for this
work item. No file was opened, parsed, fingerprinted, or imported. The declared
bibliography remains catalogue metadata only. This document does not claim
that chapter boundaries or edition identities have been verified.
