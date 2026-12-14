# EPUB Package Reader

Interprets an EPUB OPF package after the ZIP/container adapter locates it. Returns metadata, manifest, spine order, and EPUB 3 navigation / EPUB 2 NCX references. It does not extract chapter prose, summarize content, or grant reading permissions.

## XML security

The parser is injected and MUST be namespace-aware, reject DTD declarations, and disable external entities. The options passed to it are a contract, not proof that an arbitrary parser enforces them. Never parse untrusted EPUB XML with an untrusted permissive parser.

## Paths and reading order

Manifest hrefs are resolved relative to the OPF directory. Absolute paths, schemes, traversal, backslashes, encoded separators, and over-encoded paths are rejected. The caller must confirm each resolved path exists in the validated ZIP directory. The OPF spine is authoritative for reading order; linear=no is retained. Navigation labels are separate from reading order.

## Limits

No XML implementation is bundled. No chapter text is returned. Chapter numbers are not inferred from filenames. Parsing does not grant spoiler permission. The readEntry dependency is reserved for later ZIP integration and is not invoked by this metadata-only parser.

Run: node --test src/hoid/epub/packageReader.test.cjs
