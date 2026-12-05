# Hoid spoiler scope guard

`src/hoid/spoilerPolicy.ts` is a provider-neutral, fail-closed authorization primitive.

## Contract

- A reading position is scoped by `workId`, `editionId`, and `manifestRevision`.
- `unitOrdinal` must be a non-negative safe integer assigned by a trusted, versioned reading manifest. It is not a raw chapter number.
- Evidence is allowed only when all three scope identifiers match and its ordinal is at or before the reader's progress.
- Missing, malformed, cross-work, cross-edition, or stale-manifest coordinates are denied.
- Chapter labels and ordinals from different works are never compared.

## Boundary

This guard does **not** authenticate a source, verify an EPUB passage, prove a claim, sanitize provider output, or provide atomic publication. Those remain separate gates. The caller must obtain progress and manifest data from trusted application state, not from a retrieval provider or model output.

The synthetic regression cases in `tests/hoid/spoilerPolicy.test.ts` cover same-scope allowance, later-unit denial, cross-scope denial, and malformed coordinates. The repository currently has no configured test runner, so these cases have not been executed in CI.
