# PostgreSQL BIGINT mapping

## Problem

PostgreSQL `BIGINT` / `int8` values are commonly returned by node-postgres as
decimal strings. JavaScript `Number` cannot exactly represent every signed
64-bit integer. An unchecked `Number(row.revision)` can silently round a
revision or reading-unit ordinal and invalidate compare-and-swap decisions.

## Contract

`parsePostgresBigInt(value, fieldName)` is the only supported conversion
boundary when the domain intentionally uses JavaScript safe integers:

- Accept a safe integer number, or a canonical base-10 integer string.
- Reject whitespace, signs in non-canonical positions, leading zeroes,
  fractions, exponent notation, hexadecimal strings and `-0`.
- Reject values outside `Number.MIN_SAFE_INTEGER` through
  `Number.MAX_SAFE_INTEGER`.
- Never truncate, round, clamp, or silently coerce.
- Include the field name in diagnostics.

If a future domain needs the full PostgreSQL signed 64-bit range, it must retain
`bigint` end-to-end (including serialization and API contracts) rather than
loosening this parser.

## Integration requirement

Use this conversion for every PostgreSQL BIGINT field mapped into a JS-number
domain value, especially progress revisions and reading-unit ordinals. SQL
queries must not cast BIGINT to 32-bit `int` as a workaround. Keep the database
comparison/update atomic in the same transaction; this parser does not replace
transactional compare-and-swap.

## Validation

Run:

```sh
node --test src/hoid/persistence/parsePostgresBigInt.test.mjs
```

The tests cover canonical boundaries, malformed strings, unsafe int8 values,
and invalid number inputs. No database or EPUB content is needed for these unit
tests.
