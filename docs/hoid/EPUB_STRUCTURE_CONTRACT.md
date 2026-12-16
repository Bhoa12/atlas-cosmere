# Hoid EPUB structure contract

This contract accepts the output of a trusted EPUB package parser, not raw ZIP bytes.
A parser adapter is responsible for ZIP/CRC validation, container.xml and OPF parsing,
XML entity hardening, resource limits, and decoding. The contract then validates a
normalized metadata-only representation.

## Accepted data

- Package identifier and language.
- Manifest item IDs, relative hrefs, and media types.
- Ordered spine references.
- Navigation labels, relative targets, optional fragments, and hierarchy levels.

No XHTML, HTML, chapter body, quotation, summary, embedding, or local filesystem path
is accepted or returned. The returned structure is detached and frozen.

## Security and correctness

- Manifest IDs and hrefs must be unique.
- Hrefs must be relative and cannot contain dot-segment traversal or backslashes.
- Every spine reference must resolve to the manifest.
- Navigation targets must resolve to an item in the reading spine.
- Navigation IDs must be unique and levels must be bounded.

This is a post-parser contract, not a ZIP/XML sandbox. Never pass arbitrary JavaScript
objects from an untrusted plugin into it. Decode bounded JSON at the transport edge
and run the EPUB parser with resource limits and XML external-entity protections.

## Reading progress

The validated structure is an input to a later edition-specific reading manifest.
It does not itself assign chapter semantics, infer missing TOC entries, establish
cross-book spoiler dependencies, or authorize narrative evidence. Those require
separate verified metadata and progress policy.
