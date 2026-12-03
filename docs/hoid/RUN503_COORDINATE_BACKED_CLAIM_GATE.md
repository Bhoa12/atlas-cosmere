# Run 503 — Coordinate-backed claim spoiler gate

## Purpose
Bridge the canonical reading-coordinate model and claim-level spoiler authorization. Unlike the legacy chapter-number gate, this module evaluates each evidence item by exact section ID within its work's edition-scoped manifest.

## Contract
- Host orchestration supplies canonicalized claims, authoritative progress, and validated manifests.
- Each evidence item must match the current progress and manifest revision for its work.
- Evidence is checked against the reader's section in that same manifest.
- A claim is safe only when every evidence item is at or before progress.
- Unsafe claims are isolated; missing progress or revision mismatch blocks the whole decision.
- Unknown sections are treated as unsafe, never guessed by chapter number.
- This module does not establish editorial truth, verify source access, or validate EPUB locators.

## Integration boundary
This is a typed orchestration component, not a hostile-object parser. Its arguments must be canonicalized by the trusted host before invocation. Keep the existing hardened input gates at untrusted boundaries. Do not let a model/provider author progress, manifests, revisions, or section ordinals.

## Tests
Synthetic manifests only: boundary allow/block, missing cross-work progress, stale revision, unknown section, and empty evidence. No private EPUB content is used.
