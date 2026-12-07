# Source catalog sparse-array regression

## Invariant

Every array position in a source catalog is an explicit entry. A sparse slot is malformed input and must fail closed; it must not be silently ignored during validation.

## Why

JavaScript array iteration methods such as `forEach` skip holes. A catalog validator that relies on `forEach` can therefore report a sparse catalog as valid even though one or more positions were never inspected.

## Change

`validateSourceCatalog` now iterates by numeric index and checks own-property presence before reading each entry. Missing positions produce `entries[index]:sparse_entry`; ordinary malformed records and hostile inspection failures retain their existing fail-closed behavior.

## Test scope

The regression uses a synthetic sparse array with one missing slot. It contains no work-specific facts, EPUB content, or protected text. Tests are authored but have not been executed in this environment.
