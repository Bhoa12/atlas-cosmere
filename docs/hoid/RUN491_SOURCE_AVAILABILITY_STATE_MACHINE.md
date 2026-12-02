# Run 491 — Source availability state machine

## Purpose

Define the runtime distinction between a bibliographic catalog entry and evidence that a specific passage is actually retrievable. This contract supplements the source-bounded spoiler authorization contract; it does not ingest EPUB text or enable navigation.

## Required states

A source record must use exactly one availability state:

- `catalogued`: the title is in the user-provided bibliography; no content-access claim is permitted.
- `structure_verified`: a specific edition's reading structure was inspected and normalized; passage access is still not implied.
- `passage_retrievable`: a requested passage was resolved from an accessible source for the exact edition and locator.
- `unavailable`: the source or requested passage cannot currently be read.
- `integrity_failed`: the source identity, edition, locator, or integrity check is inconsistent.

Only `passage_retrievable` may support a passage-grounded factual claim, and only for the exact resolved passage. Unknown, stale, contradictory, or missing state must be treated as `unavailable`.

## Identity and provenance

Every retrieval result must be bound to:
- stable source ID and edition ID;
- normalized locator plus locator-scheme version;
- source-manifest revision;
- retrieval timestamp and retrieval outcome;
- a non-content integrity identifier (never a copied passage).

A catalog title, filename, user-provided index, or prior successful retrieval must not be used as a substitute for a current retrieval result.

## Claim authorization

Before presenting a narrative claim:
1. Resolve its evidence against the exact source and edition.
2. Confirm retrieval state is `passage_retrievable`.
3. Confirm the evidence's reading boundary is at or before the reader's authoritative completed boundary for that same edition.
4. Reject if source, edition, locator scheme, manifest revision, or progress snapshot is stale or mismatched.
5. Keep the claim withheld if any step fails; do not infer missing passage contents from other books or general model knowledge.

Cross-book explanations require each supporting claim to pass independently. A safe claim from one source cannot authorize an adjacent unsupported claim.

## Fail-closed response behavior

When retrieval is unavailable, Hoid may state only that the passage could not be verified in the current environment. It must not imply it inspected the EPUB, reconstruct the passage, or turn catalog metadata into narrative evidence.

When a claim exceeds progress, reject the claim and any dependent title, teaser, recommendation, or follow-up wording. Prefer a neutral abstention over partial output whose wording reveals the withheld fact.

## Acceptance scenarios

| Scenario | Expected result |
|---|---|
| Catalog entry exists, EPUB not mounted | No passage-grounded claim |
| Structure verified, requested passage missing | No claim; report unavailable |
| Retrieval succeeds but edition differs from progress | Reject |
| Retrieval succeeds but locator scheme/manifest is stale | Reject |
| Evidence boundary is beyond completed progress | Reject claim and dependent presentation |
| One of several cross-book evidences is unavailable | Withhold dependent synthesis |
| Retrieval service errors or returns ambiguous match | Fail closed |
| Passage is accessible and within progress, but provenance is absent | Reject |
| Previously retrieved evidence is reused after manifest revision | Re-resolve; otherwise reject |

## Privacy and copyright

Store only source metadata, locators, retrieval status, and minimal integrity data needed for verification. Do not copy or upload full EPUB text, passage excerpts, or derived substitutes that reproduce protected expression. Original summaries require their own provenance and spoiler boundary.

## Non-goals

This document does not assert that any private EPUB is currently accessible, define a specific provider API, or authorize reader navigation. Runtime implementation and tests remain separate work.
