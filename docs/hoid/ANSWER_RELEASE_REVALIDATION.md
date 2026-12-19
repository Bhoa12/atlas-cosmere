# Answer release revalidation

## Purpose
Generation is not the publication boundary. Progress can change or a source can be revoked while a provider is generating an answer. This creates a time-of-check/time-of-use (TOCTOU) gap.

The provider-neutral, fail-closed validateAnswerRelease guard compares a trusted server-side authorization snapshot immediately before generation with a second trusted snapshot immediately before publication.

## Required invariants
- Both snapshots are server-derived; never trust progress, revision or authorization values supplied by the mobile client.
- Revision, work, edition and maximum completed unit order must be identical across both snapshots.
- Authorization must remain explicitly true.
- Every citation must match the exact work and edition and remain at or before the completed-unit boundary.
- Empty, duplicated, malformed, accessor-backed or out-of-bound citations are rejected.
- Any uncertainty rejects publication.

The currently opened chapter is not implicitly completed. maxUnitOrder must come from trusted progress policy with completed-unit semantics.

## Provider independence
The guard has no dependency on an LLM SDK, database client, HTTP framework or EPUB parser. Provider adapters return candidate answers; only the application service may call this guard after obtaining fresh server-side snapshots.

## Atomic persistence requirement
This pure function does not itself make publication atomic. Production integration must execute the final revision check and answer persistence in one database transaction or equivalent compare-and-swap operation. If the revision changes before commit, abort and regenerate or return a safe retry response.

## Privacy and copyright
The guard stores no book text. Citations contain evidence IDs, work/edition IDs and structural unit order only. It does not claim semantic support; that remains the responsibility of the separate claim-support verifier.
