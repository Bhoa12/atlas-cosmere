# Safe EPUB container reader

## Purpose

This module establishes a bounded, provider-neutral ZIP ingestion boundary for private EPUB files. It extracts archive metadata and verifies entry integrity; it does not persist or publish chapter text.

## Security properties

- Archive size, entry count, per-entry size, total expanded size and compression ratio are bounded.
- Multi-disk and ZIP64 archives are rejected explicitly.
- Encrypted and unsupported compression methods are rejected.
- Entry paths must be relative and cannot traverse directories, including through percent-encoding.
- Duplicate names, local/central filename mismatches, truncated data, CRC mismatches and decompression failures are rejected.
- EPUB package discovery requires META-INF/container.xml and an existing package document.
- DTD/entity declarations are rejected in container.xml; XML parsing beyond this minimal locator remains a separate hardened adapter.

## Current limitations

This is a conservative ZIP reader, not yet a complete EPUB 2/3 parser. It does not interpret OPF metadata, EPUB navigation documents, XHTML semantics, reading order, page progression, or chapter boundaries. ZIP64 and encrypted EPUBs are intentionally unsupported. The caller must keep the original file local and must not upload its bytes to source control or an external provider.

## Test

```bash
node --test src/hoid/epub/safeZipReader.test.cjs
```
