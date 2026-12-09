# Hoid private source registry

This registry is a bibliographic inventory from the user's declaration, not proof
that the EPUB files are mounted, readable, or indexed.

## States

- `declared`: title/container was supplied by the user.
- Future states such as `verified`, `indexed`, or `retrievable` must only be
  assigned by a local ingestion process that records a file fingerprint and
  validated navigation manifest. They are intentionally not emitted here.

The five principal Roshar novels retain ordinal IDs and null titles because the
provided inventory did not specify their names. Resolve them from the EPUB
metadata/TOC only when those files are actually available.

No EPUB text, excerpts, summaries, or derived plot details belong in this registry.
