# Hoid EPUB package contract

This module validates a parser-produced, normalized OPF package model. It is not a ZIP reader, XML parser, EPUB renderer, or proof that source bytes were ingested.

## Input boundary

The upstream adapter must first enforce ZIP limits, reject unsafe archive paths, parse XML with external entities and network resolution disabled, resolve the OPF path relative to the package root, and normalize OPF metadata into the contract shape.

The validator checks:
- EPUB package version 2.0 or 3.0;
- non-empty manifest and spine;
- unique manifest identifiers and case-insensitive normalized hrefs;
- relative package-local hrefs without traversal, URI schemes, query or fragment;
- every spine idref resolves to exactly one manifest item;
- EPUB 3 has exactly one item carrying the \`nav\` property.

The output is a frozen structural snapshot. It contains metadata only; it must not contain chapter body text.

## Deliberate limitations

This contract does not validate ZIP central-directory bytes, XML well-formedness, encryption, compression ratios, media payloads, navigation XHTML targets, fallback chains, media overlays, or reading order semantics beyond spine references. Those belong to subsequent adapters and integration tests.

A successful validation means only that the normalized package model is internally coherent. It does not mark a private book as located, parsed, or indexed, and does not authorize narrative evidence or spoiler access.
