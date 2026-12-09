# Hoid: EPUB inspection boundary

This module inspects EPUB package metadata and reading order without extracting or retaining chapter bodies.

## Provider-neutral adapter contract

`inspectEpub(buffer, adapters, options)` requires two injected adapters:

- `openArchive(buffer)` returns an object with `list()` and `read(path)`. The list must contain normalized **file entries only** (no directory records), and read must return a Buffer.
- `parseXml(xml, kind)` returns normalized data for either `container` or `package`. For container it returns `{ rootfile }`. For package it returns `{ title, language?, identifier?, spine, navigation }`.

The ZIP implementation and XML parser are deliberately not selected here. A production integration must use maintained parsers, reject encrypted entries, enforce decompression-ratio limits, and validate XML with external entities disabled.

## Security and privacy

- The input must begin with a ZIP local-file signature and remain within configured byte limits.
- Archive paths are checked for traversal, absolute paths, backslashes, duplicates and excessive length.
- Package and container XML have independent size limits.
- Spine and navigation references must resolve to entries inside the archive.
- Only metadata, navigation labels, spine locators and a SHA-256 fingerprint enter the manifest.
- Chapter XHTML/HTML bodies are never read by this module.
- Any adapter or parser exception fails closed with a generic error; parser exception text is not returned.

The archive adapter must also defend against ZIP bombs and malformed central directories. The current module cannot prove those properties for an injected adapter.

## Trust states

A successful inspection means only that the injected adapters returned a structurally consistent package. It does **not** establish bibliographic correctness, source authenticity, semantic chapter boundaries, or spoiler authorization. The result must remain in an `inspected` state until edition and locator checks complete.

## Tests

Run with:

```sh
node --test src/hoid/epub/inspectEpub.test.cjs
```

Tests use synthetic adapter fixtures. They do not inspect the user's private EPUB files and do not establish compatibility with a specific ZIP/XML library.
