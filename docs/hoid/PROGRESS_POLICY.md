# Hoid IA — canonical progress policy

## Scope

`src/hoid/core/progressPolicy.ts` is a provider-neutral, pure decision function. It answers only whether a cited canonical section is at or before the reader's completed position for the same work and manifest revision.

It does **not** establish that a passage was retrieved, that a claim is semantically supported, or that a source is editorially approved. Those checks must succeed independently before publication.

## Coordinate rules

- Section IDs are resolved against the exact manifest revision for the work.
- Progress is inclusive: evidence at `completedThroughSectionId` is allowed.
- Unknown works, sections, missing progress, and revision mismatches fail closed.
- Ordinals are local to one work; never compare section positions across books.
- The function returns a reason code, not source text or a user-facing spoiler explanation.

## Required follow-up before production

1. Add adversarial tests for duplicate work/progress records, malformed manifests, and stale snapshots.
2. Validate and snapshot untrusted inputs at the host boundary; this function assumes typed, trusted records.
3. Bind its decision to the same immutable progress/manifest snapshot used by evidence authorization.
4. Recheck freshness atomically at publication time.
5. Connect edition-specific EPUB navigation to canonical section IDs without uploading protected prose.

## Validation status

No test runner is configured in the repository's current package scripts. This change has not been compiled or executed; it is an isolated policy primitive, not an end-to-end spoiler guarantee.
