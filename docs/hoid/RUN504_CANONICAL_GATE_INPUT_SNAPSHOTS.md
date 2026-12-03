# Run 504 — Canonical spoiler gate input snapshots

## Change
The coordinate-backed claim gate now snapshots claim arrays, progress arrays, records, and the manifest map using own-property descriptors before iteration. It does not invoke accessors. Sparse arrays, extra array properties, symbols, unexpected record fields, exotic prototypes, and reflection failures return a blocked invalid-input result.

## Security boundary
This gate is a deterministic spoiler-position check, not an editorial truth validator or a source-access guarantee. Trusted host services must still establish edition identity, evidence provenance, and reader-progress authenticity. Manifest internals are validated by the canonical coordinate comparator.

## Tests
Synthetic hostile-input regressions cover accessor-backed claim entries, accessor-backed progress, throwing manifest-map proxies, extra array properties, and a valid control case. Tests are added but have not been executed in this change.

## Privacy
No private EPUB text, extracted passages, or protected narrative material is included.
