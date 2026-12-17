# External Source Spoiler Gate

## Purpose

External sources (publisher pages, interviews, reviews, community posts and videos) can contain plot information beyond a reader's current position. This policy classifies and gates those sources independently of any search, browser or model provider.

## Contract

A source record contains only:

- \`sourceId\`: stable source identifier.
- \`sourceType\`: \`official\`, \`publisher\`, \`interview\`, \`review\`, \`community\` or \`other\`.
- \`url\`: HTTPS URL without embedded credentials.
- \`spoilerLevel\`: \`none\`, \`minor\`, \`moderate\`, \`major\` or \`unknown\`.
- \`scopes\`: bounded list of \`{ workId, maxUnitOrdinal }\` records.

The options record is optional; an omitted or empty record is equivalent to `allowScopedSpoilers: false`. If present, it may contain only a data property named `allowScopedSpoilers` with a boolean value. Accessors and unknown fields are rejected without invoking accessors.\n\nProgress is supplied as a bounded list of unique \`{ workId, unitOrdinal }\` records. Ordinals must come from an edition-bound reading manifest; they must not be inferred from publication order.

## Decision rules

1. Invalid shapes, accessors, unknown fields, sparse arrays and duplicate scopes fail closed.
2. A source classified \`none\` is allowed only with an empty scope list.
3. \`unknown\` is always blocked.
4. Any spoiler-bearing classification requires explicit per-request \`allowScopedSpoilers: true\`.
5. Every declared scope must be covered by the reader's progress for that exact work identifier.
6. A missing work frontier blocks the entire source.

This module does not classify source content itself. A trusted classifier or human review must supply the spoiler metadata. The gate cannot prove that a source marked \`none\` is actually spoiler-free; production must retain classifier provenance, reviewer identity, timestamp and policy version in an audit record.

## Limits

- 100 source scopes.
- 500 progress entries.
- 2,048 characters per URL.
- 256 characters per identifier.

## Validation

Run:

\`\`\`sh
node --test src/hoid/policy/external-source-spoiler-gate.test.mjs
\`\`\`

No private EPUB content, copyrighted excerpts, summaries or embeddings belong in this contract.
