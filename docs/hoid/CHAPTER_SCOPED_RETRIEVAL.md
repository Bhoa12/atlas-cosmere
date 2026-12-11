# Chapter-scoped retrieval

This module is a deterministic authorization filter over an already prepared evidence set. It is not a semantic search engine and does not parse EPUB files.

## Contract

Inputs identify one work, edition and manifest revision; the reader progress carries the same identifiers, a completed chapter ordinal and an opaque progress revision. Evidence must identify its source revision and chapter and contain an original, concise summary rather than copied EPUB prose.

Only evidence whose chapter ordinal is less than or equal to the reader's completed ordinal is returned. Unknown chapter references, duplicate identifiers, malformed manifests and progress mismatches fail closed.

## Security boundary

- Call this filter before sending any evidence to a model.
- Treat the returned summaries as the maximum context allowed for this work.
- Cross-work questions must invoke this policy independently for every work; absence of authorization for any required work means abstention.
- Recheck the progress revision atomically at publication time. This module does not provide transactional storage.
- A chapter cutoff alone cannot detect an undeclared dependency or semantic spoiler. A separate claim/dependency evaluator remains mandatory.
- The module accepts metadata and original summaries only. Do not commit EPUB text, extracted passages, private files or credentials.

## Tests

Run with Node.js 22:

`node --test src/hoid/core/chapterScopedRetriever.test.cjs`
