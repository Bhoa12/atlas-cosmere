# Hoid: explicit reading scopes

## Purpose

This module separates bibliographic relationships from reader authorization.
A sequel, shared setting, crossover, publication order, or recommendation edge
is descriptive metadata only. It never grants access to another work.

## Grant contract

A grant contains exactly:

- `workId`: canonical work identifier.
- `editionId`: exact edition identifier.
- `maxOrdinal`: highest fully completed structural unit authorized.

A request is allowed only when its work and edition match a grant and its
entire ordinal interval is at or below the granted boundary. Missing, malformed,
or ambiguous grants fail closed.

## Relationship contract

`describeWorkRelations` accepts descriptive edges (`fromWorkId`,
`toWorkId`, `kind`). It does not infer chronology, reading order, spoiler
severity, or permission. No relationship is traversed during authorization.

## Integration requirements

1. Resolve work and edition IDs from a verified local EPUB manifest.
2. Set `maxOrdinal` from the persisted progress ledger, never from chat text.
3. Re-read the progress revision before releasing a generated answer.
4. Require a separate grant for every additional work, including companion
   novellas and anthology stories.
5. Keep unknown Roshar titles and unverified bibliographic relationships
   unresolved; do not manufacture identifiers from ordinal positions.

## Validation

Run:

```sh
node --test src/hoid/policy/readingScopeRegistry.test.cjs
```

The tests use synthetic IDs and boundaries. They do not inspect or reproduce
private EPUB contents. This module is a policy primitive, not a semantic
spoiler classifier or a complete evidence-retrieval implementation.
