# Hoid private source registry

This registry is a bibliographic inventory from the user's declaration, not proof
that EPUB files are mounted, readable, indexed, or retrievable.

## States

- `declared`: title/container was supplied by the user.
- Future states such as `verified`, `indexed`, or `retrievable` must only be
  assigned by a local ingestion process that records a file fingerprint and a
  validated navigation manifest. They are intentionally not emitted here.

The five principal Roshar novels retain ordinal IDs and null titles because the
provided inventory did not specify their names. Resolve them from EPUB metadata
and the navigation document only when those files are actually available.

## Validation boundary

`validateSourceCatalog` accepts only ordinary arrays and plain records with the
four documented own data properties. It rejects sparse arrays, accessors,
symbols, custom prototypes, extra keys, duplicate IDs, and uninspectable inputs.
Inspection failures are converted to a closed rejection result.

JavaScript proxies can execute traps during reflection and cannot be reliably
identified in advance. The validator catches trap failures; callers must still
treat input crossing this boundary as untrusted and avoid invoking it on objects
from hostile realms when side-effect-free inspection is a hard requirement.

No EPUB text, excerpts, summaries, or derived plot details belong in this registry.
