# Hoid provider output boundary

## Purpose

Treat every model/provider response as untrusted input. `normalizeProviderOutput`
accepts only a bounded JSON-like envelope containing an answer and explicit claims
with evidence identifiers. It returns a detached, deeply frozen value.

## Contract

- Top-level fields: `answer`, `claims` only.
- Each claim: `id`, `text`, `evidenceIds` only.
- Every claim must cite at least one unique, syntactically valid evidence ID.
- Accessors, symbols, custom prototypes, sparse arrays, duplicate IDs, NULs,
  unknown fields and oversized values are rejected.
- No provider-specific SDK, network call, or runtime dependency is used.

## Security boundary

This module does **not** prove that a claim follows from its evidence. It does not
classify spoilers, authorize evidence, sanitize HTML/Markdown for a UI, or permit
publication. The caller must separately:
1. compare evidence IDs against the exact allow-list authorized for this request;
2. validate factual entailment and spoiler scope independently;
3. escape/render answer text safely for the target UI;
4. pass the result through the final release gate and atomic progress check.

Provider output must never be allowed to issue tools, mutate progress, grant reading
permissions, or publish directly. Unknown fields are rejected rather than ignored.

## Verification

Run:

```bash
node --test src/hoid/providers/providerOutputBoundary.test.cjs
```

All fixtures are synthetic and contain no book text.
