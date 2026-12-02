# Run 489 — Collision-free recommendation identity keys

## Change

The screen projection previously joined domain/topic values with delimiters. String values containing delimiters could collide, associating a recommendation with the wrong rationale or producing duplicate UI keys.

The adapter now uses JSON tuple encoding for pair identity, uses the same encoding for rationale lookup and projected keys, and rejects duplicate recommendation pairs within one projection.

## Safety boundary

This key is presentation identity only, not an authorization capability. Editorial approval, progress checks, and action-time authorization remain separate requirements. No reader navigation is enabled by this change.

## Validation

A regression test covers a newline-delimiter collision between distinct domain/topic pairs. Test execution and CI status must be verified on the PR's final head.

No EPUB passages or narrative claims were added. The supplied bibliography remains a catalogue only.
