# Hoid reader progress guard

This module is a provider-independent domain boundary. It does not authenticate users,
persist progress, parse EPUBs, or generate answers. Those concerns belong to adapters.

## Security invariants

1. The authenticated identity comes from the server session, never from model output.
2. A reader snapshot is accepted only when its reader ID matches that identity.
3. `completedThrough` means explicitly completed chapters. Opening or currently
   reading a chapter does not grant access to its evidence.
4. Evidence must match both the exact catalogue work and edition.
5. Evidence after `completedThrough` is denied (fail closed).
6. Before publication, the authoritative progress scope and revision are re-read.
   Any change requires discarding and regenerating the answer.

## Integration contract

- Authentication adapter: supplies the trusted reader ID.
- Progress repository: returns a monotonic revision and normalized progress record.
- Catalogue adapter: supplies stable work/edition/chapter identifiers.
- Evidence service: supplies server-owned evidence records.
- Provider adapter: receives only the already-authorized context.
- Publisher: calls `checkPublicationRevision` immediately before releasing output.

The provider must never supply or widen the authorized evidence ID set. Cross-book
spoiler dependencies require a separate, explicit dependency policy; this module
intentionally does not infer reading order between works.

## Run tests

```sh
node --test src/hoid/runtime/reader-progress-guard.test.mjs
```

## Limitations

This is a pure policy module, not a complete transaction implementation. A production
publisher must perform the final revision read and publication under the repository's
transaction/consistency guarantees (or use an equivalent compare-and-swap boundary).
