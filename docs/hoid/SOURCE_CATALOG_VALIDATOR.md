# Source catalog validator

`validateSourceCatalog` is a provider-neutral runtime guard for metadata records. It does not open EPUB containers, verify their contents, authorize retrieval, or establish that a passage supports a claim.

## Fail-closed checks
- Record shape, allowed fields, required identifiers, EPUB format, and enumerated verification states.
- Opaque container handles only: no path separators or URL-like schemes.
- Unique source and container identifiers within the submitted catalog.
- Rights policy fixed to metadata and original summaries only.

## Boundaries
A valid record means only that metadata conforms to this contract. `indexStatus: verified` does not imply a verified chapter map or accessible passage. `contentAccessStatus: available` must be set only by a trusted source adapter after a real access check. Never place passage text, filesystem paths, credentials, or public URLs in catalog records.

Focused tests: `node --test tests/hoid/validateSourceCatalog.test.mjs`.
