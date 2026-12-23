# EPUB reading manifest contract

## Scope

This module builds a reading manifest from a normalized EPUB package supplied by an archive/XML adapter. It does not open ZIP archives, parse XML, extract XHTML body text, or retain book prose. Those responsibilities remain behind an adapter boundary and must be implemented with a maintained parser in a later integration.

## Required input

- Stable catalogue work ID.
- Explicit edition ID.
- OPF-derived metadata: title, language, identifier.
- Manifest entries with unique IDs, relative hrefs and media types.
- Spine references in reading order.
- Navigation entries with labels, relative hrefs and a controlled kind.

## Output

The result contains metadata, ordered spine locators, navigation-derived reading units, a deterministic revision, and an explicit `storedFullText: false` marker. The revision is derived from normalized structure and identity, not from copyrighted body text.

## Security invariants

- Reject missing work or edition identity.
- Reject duplicate manifest IDs and invalid spine references.
- Reject absolute, scheme-based and traversal hrefs.
- Reject navigation targets that do not resolve into the readable spine.
- Never infer chapter boundaries from body text.
- Never create progress or narrative evidence from this manifest alone.
- Import status remains `normalized` only; readiness requires separate edition review and spoiler-policy validation.

## Test command

```bash
node --test packages/hoid-core/epub-reading-manifest.test.mjs
```

Tests use synthetic metadata fixtures only. They do not represent inspection of the user's private EPUB files.
