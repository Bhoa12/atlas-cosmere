# EPUB resource href validation

This utility resolves an EPUB-relative href to an archive-relative locator without opening an EPUB or reading publication content.

## Contract

- Rejects absolute paths, network-path references, URI schemes, backslashes, control characters, malformed percent escapes, and encoded path separators.
- Resolves relative parent segments only while they remain within the archive root.
- Separates query and fragment; decodes a fragment for later target validation.
- Returns a locator-only result. It does not establish that the target exists, is in the manifest, or is a verified chapter boundary.
- Never authorizes evidence or spoiler release.

The caller must still validate the normalized path against the verified package manifest, validate fragment targets against the resource, and bind the locator to the source digest and edition. A rejected or ambiguous locator must fail closed.

## Tests

Synthetic Node tests cover relative resolution, root escape, unsafe URL forms, encoded traversal, query/fragment handling, and malformed input. No private EPUB bytes or narrative text are used.
