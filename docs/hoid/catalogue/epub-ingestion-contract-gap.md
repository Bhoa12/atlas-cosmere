# Hoid EPUB ingestion composition gap

## Reviewed source proposals (2026-12-25)

These are independent open proposals; this harness does not import their branches.

- PR #832 archive reader: `0b29cc7939e0c48e835417aea3589ffd31650bbe`, based on main.
- PR #836 XML/OPF parser: `ecdab1496a738f74d9d1c3054b4bff7774bff753`, based on main.
- PR #831 normalized reading manifest: `73d100c11bd591cd839f71ec3e652845eea97e16`, based on main.
- PR #834 URI resolver: `707ce170b3bdaaebed5118a3dc71c05805492ddd`, based on main.
- PR #835 URI escaping correction: `8c26fcc86461ce9da9d5e0a7ba5c6cd604de5f55`, based on PR #834, not main.

## Verified CI boundary

PR #832 head SHA had workflow run 51323685716, conclusion failure. Its test job had 9 tests: 2 passed and 7 failed. The log shows six tests fail while constructing synthetic ZIP fixtures because `0o100644 << 16` produces a negative signed integer passed to `Buffer.writeUInt32LE`. The non-ZIP fixture is only six bytes, so the parser correctly returns `ARCHIVE_SIZE_LIMIT` before it can return `ZIP_EOCD_MISSING`; the expected error is inconsistent with the fixture. This is a test-fixture defect, not evidence that the archive parser itself passed.

PR #836 head SHA has workflow run 51372244016 with conclusion success. PR #831 has no pull_request workflow run observed for its reviewed head SHA. Passing #836 alone does not establish a working archive-to-manifest ingestion path.

## Concrete composition gaps

1. #832 `readMetadataEntry()` returns bytes; #836 XML parsers accept strings. A bounded fatal UTF-8 adapter must decode only allowlisted metadata entries and reject malformed sequences.
2. #836 `parseEpubPackage()` returns spine objects containing `idref`, while #831 requires an array of string IDs.
3. #836 returns a navigation resource descriptor (or null); #831 requires parsed navigation entries. A separate bounded EPUB 3 nav / EPUB 2 NCX parser and normalizer is missing.
4. The URI resolver only returns a normalized path. The composition must verify the path exists in the validated central directory and that its archive role/media type is permitted.
5. The corrected resolver #835 is stacked on #834. It is not present on main and must not be treated as an independent dependency.
6. No private EPUB bytes were available in this audit. No edition identity, chapter boundaries, or narrative evidence is verified for the reader's files.

## Required next integration

A later vertical adapter should accept a declared work ID and explicit edition ID, read only container.xml and OPF metadata through the bounded ZIP allowlist, parse and resolve the navigation document, normalize OPF spine and navigation into #831's input contract, and emit a metadata-only manifest. It must not read spine XHTML bodies, retain prose, create progress, or authorize evidence. The result remains `normalized` until edition review and spoiler-policy admission are independently completed.

## Safety

No unmerged PR code was imported or simulated as integrated. No other branch or PR was modified. No private EPUB, book prose, excerpt, summary, embedding, Q&A answer, or theory is included. All Arcanum Q&A remains globally quarantined.
