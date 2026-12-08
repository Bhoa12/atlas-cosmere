# Canonical reader-progress snapshot

This helper accepts only explicit metadata for one work and one edition:
- stable work and edition identifiers;
- a version identifying the verified boundary map;
- the authoritative progress revision;
- a non-negative safe-integer boundary ordinal.

It does not derive order from chapter names, EPUB spine positions, or guessed numbering. Callers must establish that the map matches the exact edition before constructing the snapshot. A null result is a fail-closed rejection.

The snapshot is detached and frozen. It is not, by itself, spoiler authorization: evidence still needs provenance and boundary checks, semantic spoiler review, and publication-time revalidation of the progress revision. Missing/unavailable source passages must remain unavailable rather than being inferred.

Tests use synthetic identifiers only and contain no narrative material.
