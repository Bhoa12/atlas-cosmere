# EPUB reference resolution

This module resolves an OPF-relative URI reference to a normalized archive path. It performs no file access and does not parse or retain EPUB content.

## Security rules

- Reject absolute paths, URI schemes, query strings, backslashes and control characters.
- Percent-decode each path segment exactly once.
- Reject decoded dot segments, encoded path separators, malformed escapes and colon-bearing segments.
- Preserve fragments separately from archive paths; reject empty or malformed fragments.
- Resolve relative paths against the OPF document directory.

The caller must still verify that the resolved path exists in the validated ZIP central directory and that its media type and role are permitted. This utility is not an XML parser and does not authorize reading spine XHTML.

## Test

```bash
node --test packages/hoid-core/epub-reference.test.mjs
```

Synthetic URI fixtures only; no private EPUB or narrative text is used.
