# Safe EPUB XML and OPF adapter

This bounded parser handles package metadata only. It never reads chapter XHTML bodies, fetches external resources, resolves external entities, or invokes a model provider.

## Security
- Rejects DTDs, entity declarations, unknown entities and unsupported declarations.
- Accepts predefined XML entities and numeric character references.
- Performs no filesystem or network access.
- Bounds input bytes, nesting depth, node count and attributes per element.
- Checks container/OPF namespaces, unique manifest IDs and resolvable spine IDs.

## Output
`parseEpubContainer()` returns the package path. `parseEpubPackage()` returns bibliographic metadata, manifest descriptors, spine order, the EPUB 3 navigation descriptor and the EPUB 2 NCX `toc` ID. It omits XHTML body content. Callers must pass paths through the separately audited URI resolver and verify archive membership before access.

## Limitations
This is a constrained non-validating XML parser for EPUB package metadata, not a general XML implementation. NCX and EPUB 3 navigation document parsing remain separate work. The private Cosmere/Roshar EPUBs are not included or inspected.
