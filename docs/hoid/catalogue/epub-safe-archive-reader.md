# Safe EPUB ZIP archive reader

This adapter opens a bounded ZIP container and exposes metadata-oriented entries only. XML parsing remains an injected adapter responsibility. It never exposes a generic entry reader and refuses chapter body reads.

## Security

- Reject multi-disk ZIP, ZIP64, encryption, data descriptors, unsupported compression, non-UTF-8 names, symlinks, duplicate paths and traversal paths.
- Bound archive bytes, entry count, per-entry extraction, total extracted bytes and compression ratio.
- Validate local headers against central-directory metadata and verify CRC-32.
- Allow only META-INF/container.xml, OPF resources and navigation resources (NCX, or XHTML paths explicitly supplied by the trusted OPF navigation adapter). Directory records are ignored after path validation.
- Do not open spine XHTML documents; only package and navigation metadata may be parsed.

## XML adapter contract

The next layer must use a maintained XML parser with DTD/external entities disabled, no network resolution, bounded depth/size and namespace-aware local-name handling. Parse container.xml, the selected OPF and the declared navigation resource only. The XHTML navigation path must be derived from the OPF navigation property and passed through trusted server composition; arbitrary XHTML paths are not readable.

Defaults: 32 MiB archive, 256 entries, 4 MiB per extracted metadata entry, 16 MiB total extracted data and 100:1 compression ratio. Limits are configured only by trusted server composition.

## Validation

Run `node --test packages/hoid-core/epub-safe-archive.test.mjs`. Tests create synthetic ZIP archives in memory and do not inspect the user's private EPUBs.
