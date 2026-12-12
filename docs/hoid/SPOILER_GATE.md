# Hoid — deterministic spoiler gate

## Purpose

This module is a provider-independent authorization primitive. It decides whether
a disclosure may be shown given an explicit set of narrative dependencies and
the reader's progress per work.

It does **not** inspect prose, infer canon relationships, parse EPUBs, or claim
that an allowed statement is factually correct. Those responsibilities belong
to separately versioned catalog, retrieval, claim-validation, and semantic
review components.

## Contract

`authorizeDisclosure({ readerProgress, requiredProgress })`

- `readerProgress`: map of stable work IDs to the highest completed chapter.
- `requiredProgress`: complete dependency frontier for the proposed disclosure;
  each item is `{ workId, throughChapter }`.
- Missing progress, malformed dependencies, and duplicate work IDs fail closed.
- Every dependency must be satisfied. Cross-work disclosures therefore require
  progress in every referenced work, not merely the work named in the question.
- The result contains authorization metadata only, never source text.

The dependency frontier must come from a trusted, versioned editorial/catalog
process. Do not let an LLM invent or downgrade it. Unknown or unclassified
dependencies must be represented as unsatisfied by the caller.

## Security boundary and limitations

This is a deterministic gate, not a semantic spoiler detector. It cannot detect
an undisclosed dependency omitted from the supplied frontier. Production
integration must bind the frontier to a signed/versioned catalog revision and
the exact claim/evidence bundle, then re-check the reader progress immediately
before publication. If the frontier is absent, stale, or cannot be verified,
the caller must abstain.

Never use a global chapter number across books. Chapter ordinals are scoped by
stable work ID and edition/manifest in the upstream reading-context contract.
The current primitive accepts normalized chapter ordinals; edition validation
must happen before calling it.

## Tests

Run with Node's built-in test runner:

```bash
node --test src/hoid/core/spoilerGate.test.cjs
```

All test fixtures are synthetic and contain no copyrighted narrative text.
