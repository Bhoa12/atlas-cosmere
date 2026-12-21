# Hoid reader progress guard

This provider-independent policy module defines the trusted reading boundary. It does
not authenticate users, persist progress, parse EPUBs, retrieve passages, or generate
answers; those responsibilities belong to adapters.

## Security invariants

1. The authenticated reader ID is supplied by the server session, never by model output.
2. Progress is accepted only when its reader ID matches the authenticated identity.
3. Progress and evidence inputs must be plain records with exact own data properties.
   Symbols, unknown keys, accessors and exotic prototypes are rejected; getters are
   never evaluated during validation.
4. `completedThrough` means explicitly completed chapters. Opening or currently reading
   a chapter does not grant access to evidence from that chapter.
5. Evidence must match the exact catalogue work and edition.
6. Evidence after `completedThrough` is denied (fail closed).
7. Before publication, the authoritative reader/work/edition/revision tuple is re-read.
   Any drift requires discarding and regenerating the answer.

## Integration contract

- Authentication adapter: supplies the trusted reader ID.
- Progress repository: returns a monotonic revision and normalized progress record.
- Catalogue adapter: supplies stable work, edition and chapter identifiers.
- Evidence service: supplies server-owned evidence records.
- Provider adapter: receives only already-authorized context.
- Publisher: re-reads progress immediately before releasing output.

The provider must never supply or widen the authorized evidence ID set. Cross-book spoiler
dependencies require a separate explicit dependency policy; this module does not infer
reading order between works.

## Run tests

```sh
node --test src/hoid/runtime/reader-progress-guard.test.mjs
```

## Consistency limitation

The final revision check is a pure policy guard, not an atomic publication transaction.
A production publisher must perform the read/check/write within the same database
transaction or equivalent compare-and-swap boundary. A check followed by an unrelated
write still has a time-of-check/time-of-use race.
