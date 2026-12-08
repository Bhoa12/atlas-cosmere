# Cross-work spoiler gate

## Scope

`authorizeCrossWorkEvidence(progressByWork, evidenceItems)` is a provider-neutral, metadata-only gate. It applies the explicit boundary for each evidence item's exact work independently. It never infers reading order between works.

## Contract

- `progressByWork` must be a plain record keyed by exact work ID. Each value carries the work ID, edition ID, verified boundary-map version, progress revision, and non-negative boundary ordinal.
- Every evidence item carries a unique evidence ID, exact work/edition/map identifiers, source and locator IDs, and an inclusive ordinal interval.
- Every evidence work must have an own-property progress entry. Inherited authorization is not accepted.
- Evidence edition and boundary-map identifiers must match that work's progress. The complete interval must end at or before the explicit boundary.
- Any invalid, missing, duplicate, or mismatched evidence fails closed. A mixed batch is denied if any item is unauthorized.
- Decisions contain only a status and generic reason; blocked payloads and source text are never echoed.

## Decision statuses

- `allow`: every evidence item is within its own explicit work boundary.
- `deny_spoiler`: the work is not explicitly opted in or evidence exceeds its boundary.
- `deny_unverified`: evidence scope, identity, edition, map, or interval is invalid or mismatched.
- `abstain`: the input structure is invalid or cannot be safely inspected.

## Security and integration limits

This gate does not authenticate EPUBs or locators, detect spoiler semantics in prose, establish claim entailment, or revalidate progress atomically at publication. The release pipeline must still run source-authenticity, claim-support, semantic-spoiler, and final progress-revision checks. Progress in one book never grants permission for another.

Tests use synthetic identifiers only. No private EPUB text or narrative fixtures are included.
