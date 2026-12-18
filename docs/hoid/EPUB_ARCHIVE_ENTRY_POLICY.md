# EPUB archive entry policy

This policy validates ZIP central-directory metadata before any member is decompressed. It is intentionally independent of the ZIP implementation: a concrete archive adapter must expose each entry's raw path, compressed size, uncompressed size and (when available) Unix mode.

## Limits

- 20,000 entries per archive
- 256 MiB aggregate uncompressed size
- 32 MiB maximum uncompressed size per entry
- 200:1 maximum compression ratio

Absolute paths, drive-prefixed paths, backslashes, traversal segments, percent-encoded traversal/separator bytes, duplicate normalized paths, symbolic links and special filesystem objects are rejected.

The function returns only validated metadata. It does not extract files, resolve symlinks, or provide a ZIP decoder. The adapter MUST enforce these limits against central-directory metadata before decompression and MUST also enforce streaming byte counters while reading, because archive metadata can be malformed or dishonest.

## Integration requirement

The EPUB inspector must call this policy before reading container.xml, the OPF or navigation data. Until a production ZIP adapter exists and streaming limits are tested, real user EPUBs must remain unverified.
