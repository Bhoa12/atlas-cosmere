# Main-based Hoid core composition harness

This branch is based directly on main and tests a narrow composition of three
separately open, unmerged PR snapshots. It does not vendor, cherry-pick, or
merge their implementation into this branch.

## Pinned dependencies

- PR #757 reader-progress guard:
  `15563cf8436e7d08cf65440444473cb1e8abd57e`
- PR #790 private catalogue admission:
  `c5b2bcb453cb8664c11791fa82c5db999d35cae7`
- PR #817 atomic publication fence:
  `cc5378bdaf5a79d7232ae243a02601232f07381b`

The workflow checks each exact SHA into its own dependency directory with
credential persistence disabled. The test imports only those pinned modules.

## What this proves

- Metadata-only admission for an exact declared work.
- A reader snapshot minted from an authenticated subject and supplied progress.
- Exact work/edition and completed-chapter evidence authorization.
- A provider-neutral publication fence that returns success only after its
  injected publisher reports a committed transaction.
- Denial of evidence beyond the completed chapter and denial of an uncommitted
  publication.

All identifiers and answer text are synthetic.

## Explicit limits

This harness does not prove that the caller's reader ID actually came from a
production authentication session, that progress was loaded from durable
storage, or that the publisher performs a real database transaction. PR #817
defines a transaction contract; its adapter must still implement compare,
grant revalidation, persistence, commit, and rollback atomically.

It does not include generation-port PR #850 because its pinned implementation
currently fails the separate adversarial harness in PR #885. It does not include
the claim-binding/orchestrator stack (#792–#799), the semantic verifier, or
the PostgreSQL/RLS adapter stack (#776–#778/#873). Those are explicit release
dependencies, not simulated integrations.

The reader-progress dependency PR #757 currently has a failing hosted test for
a revoked Proxy: Array.isArray throws before the reflection catch. This harness
does not suppress or claim to fix that defect; its own successful composition
tests would not certify the dependency's full test suite.

No EPUB bytes, excerpts, summaries, embeddings, Q&A text, or provider credentials
are used. The declared EPUB catalogue remains metadata-only.
