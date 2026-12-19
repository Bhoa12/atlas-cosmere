# EPUB metadata-only structure import

## Purpose
This module defines a provider-neutral boundary between an EPUB parser and Hoid's bibliographic catalog. It normalizes navigation structure only: work, edition and source identifiers plus ordered unit metadata (title, kind, stable ID and parent relation).

## Privacy and copyright boundary
The normalizer rejects payload fields commonly used to carry protected book text or markup: text, content, body, html, xhtml, plaintext and paragraphs. It does not open EPUB archives, extract passages, generate summaries, or claim that a private source has been imported. A separate parser adapter must expose only navigation metadata.

## Trust model
- sourceRef is an opaque reference supplied by a trusted ingestion service; this function does not authenticate it.
- workId and editionId must be resolved against the approved catalog by the caller.
- The parser adapter is replaceable; no EPUB vendor or cloud service is required.
- The returned structure is immutable and contains no passage text.
- Duplicate IDs/orders, unknown parents and parent cycles fail closed.

## Reading-progress integration
Each normalized unit can become a reading-position anchor after a trusted backend assigns it to a verified edition. Do not infer completion from an opened unit. Progress remains server-authenticated and revisioned. Chapter numbering must not be inferred from display titles; stable unit IDs and explicit order are authoritative.

## Current limitation
The user's private EPUB bytes were not available to this run. This change implements and tests the metadata contract only; it does not claim to have parsed cosmere.epub or the Roshar EPUBs.
