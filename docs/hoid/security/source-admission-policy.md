# Hoid source admission policy

## Purpose

Keep narrative evidence from verified reader-owned editions separate from public
reference material, author Q&A, community wikis, and promotional media.

## Rules

- A reader-owned EPUB can pass the **metadata admission** check only after its
  structure, edition identity, manifest identity, and SHA-256 digest are verified.
- Metadata admission does not enable narrative retrieval. Chapter-level progress
  and the canonical evidence spoiler gate remain mandatory.
- Official author statements are separate external authorities, not chapter
  evidence. They remain quarantined unless a future, explicit, request-scoped
  policy is designed and reviewed.
- Community references are untrusted discovery material and never evidence.
- Promotional material explicitly classified as non-canonical is never admitted
  as canon evidence.
- Unknown origins and malformed records are denied by default.

## Current private catalogue

The 24 reader-declared Cosmere/Roshar works remain in
`declared_not_ingested` until the actual EPUB bytes are inspected. No file,
edition, chapter structure, or narrative passage is claimed to be verified here.

## Validation

```sh
node --test src/hoid/security/source-admission-policy.test.mjs
```

Tests use synthetic metadata only. No copyrighted book text, excerpts, summaries,
or embeddings are stored.
