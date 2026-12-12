# Authoritative reading-progress contract

This module is a fail-closed **structural authorization primitive**, not an authentication system.

## Snapshot schema (version 1)

A snapshot is loaded by a trusted server-side progress repository and contains:
- `readerId` and monotonically increasing integer `revision`;
- one or more unique work identities;
- exact `editionId` and `manifestRevision`;
- `completedThroughChapter`, a zero-based or one-based chapter ordinal as defined by the manifest (the same convention must be used end-to-end).

The caller must obtain this object from the authenticated server-side repository. Never accept a client-supplied snapshot as authoritative merely because it passes this validator. Authentication, storage integrity, and reader ownership checks belong to the service boundary.

## Disclosure frontier

Every answer requiring narrative facts must supply a non-empty frontier. Each dependency identifies the exact work, edition, manifest revision and minimum chapter ordinal required. Missing, duplicate, malformed, unknown, mismatched or insufficient dependencies deny authorization.

The function deliberately does not infer dependencies, interpret EPUB contents, or decide whether a claim is semantically supported. An incomplete frontier is a catalog/editorial failure and must not be treated as safe.

## TOCTOU / publication requirement

The returned `snapshotRevision` is a revision token, not a publication permit. Before publishing, the service must compare it with the reader's current authoritative revision and re-run authorization if the revision changed. Ideally perform this check and publication reservation in one transaction. Any answer mutation after safety evaluation invalidates the evaluation.

## Privacy and source handling

This contract stores identifiers and chapter ordinals only. Do not put EPUB text, excerpts, private file paths, or provider credentials in progress records or logs. Bibliography entries are catalog metadata until their source bytes and chapter manifests have actually been inspected.
