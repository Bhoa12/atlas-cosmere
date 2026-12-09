# Edition-bound progress authorization

The progress gate authorizes an evidence candidate only when its work ID, edition ID, and manifest revision exactly match the verified reader-progress snapshot. Chapter ordinals are comparable only inside that exact scope.

## Decision order

1. Read own data properties once; reject accessors, exotic objects, and inspection errors.
2. Require non-empty work, edition, and manifest identifiers on both progress and evidence.
3. Require exact work, edition, and manifest-revision equality.
4. Require non-negative safe-integer chapter ordinals.
5. Permit only evidence at or before the verified ordinal.

A mismatch returns a typed denial (`different_work`, `different_edition`, or `different_manifest`). Missing or malformed scope is denied. Labels and chapter titles are never used to infer ordering.

## Trust boundary

This is a structural gate, not a manifest authenticator, EPUB parser, semantic spoiler detector, factual entailment verifier, or atomic publication mechanism. The caller must supply progress and evidence whose manifest revisions were independently verified. Cross-work chronology and interludes remain unsupported and must be denied by this gate.

## Test coverage

Synthetic tests cover same-scope authorization, future chapters, work/edition/manifest mismatch, missing fields, invalid ordinals, accessors, and hostile proxies. Tests have not been executed in this change.
