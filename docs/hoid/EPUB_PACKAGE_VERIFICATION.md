# EPUB package verification boundary

## Purpose

Define the minimum checks an EPUB adapter must complete before Hoid may treat its metadata or navigation as verified. This contract is provider-neutral and does not imply that any private EPUB is present or readable.

## Trust states

An adapter result must distinguish:

- `catalog_only`: the title is in the user-supplied bibliography; no bytes have been inspected.
- `package_unverified`: bytes were located, but package checks did not complete.
- `package_verified`: container and package metadata passed structural checks.
- `navigation_verified`: every accepted navigation target resolves to a manifest resource and a valid fragment where applicable.
- `content_located`: a requested passage has a verified resource locator and a stable, edition-bound location.
- `content_unavailable`: the requested resource or passage could not be read.

These states are not interchangeable. In particular, package or navigation verification does not establish factual support, chapter semantics, or spoiler safety.

## Required package checks

The adapter must:

1. Treat the EPUB as an untrusted ZIP container; reject malformed archives, duplicate normalized paths, path traversal, unsupported compression, and resource limits exceeded.
2. Resolve `META-INF/container.xml` and the declared package document without assuming a fixed filename.
3. Parse XML with external entities and network resolution disabled; reject malformed XML and ambiguous package roots.
4. Validate unique manifest item identifiers, safe resource paths, and supported media types.
5. Preserve the package's declared reading order; never derive chronology from filenames or directory order.
6. Resolve navigation entries only against manifest resources; record unresolved entries as unavailable rather than guessing.
7. Bind all locators to a stable source digest and edition identity. A locator from one edition must not be reused for another.
8. Enforce bounded archive size, entry count, decompressed size, nesting, and processing time.

## Output contract

Return only metadata and structural locators needed by the reader experience:

- source digest and package identifier;
- declared title/language and edition metadata, if present;
- manifest identifiers and normalized resource paths;
- spine order and navigation labels/targets;
- verification state and non-sensitive error codes.

Do not return chapter prose, embedded text, or extracted passages from this adapter. Any later passage retrieval must be a separate, access-controlled operation with its own source and copyright boundary.

## Chapter boundaries

A navigation label is not automatically a chapter boundary. Chapter mapping may be marked verified only when the adapter can establish a stable mapping between the declared navigation entry and a content location in that exact edition. Ambiguous or absent mappings remain unknown. Do not infer missing chapter titles or boundaries.

## Spoiler and evidence separation

This contract is only a package-integrity gate. It cannot authorize evidence or release an answer. Before use in a response, evidence still requires:

- exact-work and exact-edition binding;
- verified reader progress and boundary map;
- claim-to-evidence linkage and trusted support assessment;
- semantic spoiler assessment;
- atomic progress-revision revalidation at publication.

Any missing, stale, ambiguous, or failed check must fail closed.

## Conformance cases

1. Reject a ZIP entry whose normalized path escapes the archive root.
2. Reject duplicate paths after normalization.
3. Reject XML with external entity resolution enabled or malformed package XML.
4. Reject duplicate manifest IDs and missing manifest targets.
5. Preserve spine order even when filenames sort differently.
6. Mark unresolved navigation targets unavailable; never guess.
7. A changed source digest invalidates previously issued locators.
8. A valid package with no accessible requested passage remains `content_unavailable`.
9. Package verification alone never yields spoiler authorization.

No private EPUB bytes, excerpts, summaries, or plot-derived fixtures belong in these tests.
