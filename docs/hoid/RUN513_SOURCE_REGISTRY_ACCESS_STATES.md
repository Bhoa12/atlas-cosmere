# Hoid IA — Source registry and access states (Run 513)

## Purpose

Keep bibliography metadata separate from evidence availability. A catalog entry is never proof that an EPUB is mounted, readable, or suitable to support a claim.

## Registry record

A registry record contains only:
- `workId`: stable internal identifier;
- `displayTitle`: catalog title;
- `sourceBundleId`: supplied bundle identifier (for example, `cosmere.epub` or a Roshar EPUB bundle);
- `editionId` and `manifestRevision`: populated only after the actual source and its reading structure have been inspected;
- `availability`: one of `unknown`, `available`, `unavailable`;
- `inspectionStatus`: one of `not-inspected`, `metadata-inspected`, `structure-inspected`;
- `lastVerifiedAt`: host timestamp, absent until an actual inspection;
- `contentDigest`: optional digest of a locally held source; never a substitute for access control.

Do not store passage text, generated quotations, or plot summaries in this registry.

## State transitions

- Initial catalog import: `unknown / not-inspected`.
- Successful file-open and metadata read: `available / metadata-inspected`.
- Successful parse of navigation/reading order: `available / structure-inspected`.
- Missing file, parse failure, permission denial, or stale handle: `unavailable` (retain the failure class, not exception text).
- A later successful inspection may restore `available`; prior evidence must still be revalidated against the current digest and manifest revision.

Never transition to `available` based on a filename, user-provided bibliography, cached model knowledge, or a previous session alone.

## Claim-time requirements

Narrative evidence must carry a source identity, edition, manifest revision, canonical section locator, and a successful retrieval receipt from the current source handle. The host independently verifies:
1. receipt/source identity and freshness;
2. evidence-to-claim support;
3. section authorization under the reader's progress and selected spoiler policy;
4. current progress/policy revisions at atomic publication.

Any missing or mismatched field yields abstention. Do not silently fall back to model memory or another edition.

## Catalog seed

The user-provided titles may be loaded as catalog metadata only. For `cosmere.epub`, use the supplied title index; for Roshar, use the supplied five main novels plus *Danzante del Filo* and *Esquirla del amanecer*. Do not infer exact EPUB filenames, edition identifiers, chapter numbering, or availability from this list. Those fields remain unverified until inspected in the runtime.

## Privacy and copyright

Keep original EPUBs outside the repository. Persist only bibliographic metadata, structural reading coordinates, source digests, and original summaries whose claims have verified evidence. Diagnostics may report stable error codes and source IDs, never passage text or provider exception messages.

## Acceptance checks

1. Catalog-only entry remains `unknown`.
2. Filename presence without successful open does not grant availability.
3. Parse failure yields unavailable and no narrative retrieval.
4. A source digest or manifest revision change invalidates prior receipts.
5. A retrieval receipt for a different edition is rejected.
6. Missing passage causes abstention, not model-memory completion.
7. Registry serialization contains no passage or summary fields.
8. Diagnostics contain no source text.
