# Hoid EPUB structural inspector

Provider-neutral structural inspection over an injected archive port.

- `archivePort.open(bytes)` returns `list()` and `readText(path)`.
- `digestPort.sha256(bytes)` computes the digest locally.
- Only container metadata, OPF package metadata, manifest, spine and navigation labels are read.
- Spine XHTML body documents are never opened; no prose, excerpts, images or embeddings are returned.
- The report binds edition identity, SHA-256 digest, manifest revision and ordered structural units.

The archive adapter is not implemented here. A production ZIP adapter must enforce decompressed-size, compression-ratio, entry-count and path limits. The inspector independently rejects traversal paths, duplicate names, oversized XML, DTD/entity declarations and unresolved resources.

The minimal XML reader intentionally supports only the constrained fixtures covered by tests. Before production use, add namespace/encoding fixtures and EPUBCheck-derived conformance tests. Ambiguous or unsupported files must remain unverified. The manifest revision is conservatively bound to the whole-file digest, so any byte-level change invalidates progress bindings.
