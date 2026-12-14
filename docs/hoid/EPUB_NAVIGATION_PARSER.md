# Hoid EPUB Navigation Parser

This module consumes a normalized XML tree supplied by an injected parser adapter. It deliberately does not choose an XML library. The adapter must disable DTD processing and external entities before returning nodes with `name`/ `localName`, `attributes`, `children`, and optional `text` or `textContent`.

Supported formats:
- EPUB 3 Navigation Document: selects the TOC nav by `epub:type="toc"` or `role="doc-toc"`, then walks nested ordered lists.
- EPUB 2 NCX: walks `navMap/navPoint` and resolves each `content@src`.

Every target is resolved relative to the navigation document, checked against the package manifest, and required to exist in the spine. Output preserves nested hierarchy, fragment identifiers, spine ordinal, and linear/non-linear status. It stores no chapter prose.

The parser fails closed on missing targets, unsupported formats, malformed paths, empty navigation, or targets outside the manifest/spine. It does not infer chapter semantics from filenames or labels; classification of parts, chapters, prologues, interludes, and epilogues remains a later evidence-backed step.

Run:
```bash
node --test src/hoid/epub/navigationParser.test.cjs
```

The parser accepts a normalized tree, not raw XML. Production integration must provide a hardened XML adapter and test it against representative EPUB 2/3 fixtures. No private Cosmere EPUB was accessed or ingested by this change.
