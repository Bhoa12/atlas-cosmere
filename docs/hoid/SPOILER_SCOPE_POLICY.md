# Hoid: spoiler scope policy

## Purpose

This module is a provider-independent, fail-closed authorization boundary for retrieved evidence. It does not retrieve EPUB content, infer chronology, classify semantic spoilers, or decide publication safety by itself.

## Trust model

- Chapter ordinals and `outlineVersion` must originate from a locally verified reading outline.
- Evidence must carry a stable identifier, matching work/edition/outline metadata, an ordinal, and `verified: true`.
- The current work is authorized only through `completedOrdinal`.
- Evidence from another work is denied unless the reader has an explicit grant for that exact work, edition, and outline version. Grants carry their own maximum ordinal.
- Callers should pass the revision observed when retrieval began. A changed revision is rejected as stale.
- Any malformed input or reflection failure denies authorization.

## API

```js
const { authorizeEvidence } = require('./spoilerScopePolicy.cjs');
const decision = authorizeEvidence(progress, evidence, observedRevision);
```

The result is immutable and contains `allowed`, a stable denial reason, and (on success) the evidence ID and progress revision.

## Important limitations

This is an ordinal scope gate, not a semantic spoiler detector. A passage from an earlier chapter can foreshadow a later event, and chapter-level boundaries may be too coarse for a reader who is partway through a chapter. Production retrieval should therefore use finer-grained verified locators where available and apply a separate semantic review to both retrieved context and generated output. Unknown ordering, missing edition identity, unverified locators, and missing cross-work consent must remain blocked.

The module is intentionally CommonJS and has no provider, UI, storage, EPUB parser, or network dependency. It contains no book text.
