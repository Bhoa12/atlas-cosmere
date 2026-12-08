# EPUB metadata boundary

## Purpose
Normalize metadata supplied by an EPUB container adapter without treating the
catalog entry or parsed navigation as readable narrative content.

## Adapter contract
The upstream adapter must provide `epub-metadata-v1` with source/package IDs,
title, optional language, identifiers, and navigation entries. This module does
not open ZIP files, parse XML, extract text, or validate the adapter's claims.

## Safety invariants
- Output is metadata-only; it contains no publication text.
- Navigation labels and hrefs are locators, not evidence.
- `contentIndexed` and `evidenceAuthorized` remain false.
- Missing, malformed, or accessor-backed fields fail closed.
- The adapter must separately verify source bytes, package relationships, and
  navigation targets before claiming provenance or chapter boundaries.

## Not yet provided
No private EPUB is asserted to be mounted or accessible. No chapter map is
inferred from labels. Source-byte hashing, OPF/NCX/nav parsing, locator
resolution, edition identity, and progress authorization remain separate work.
