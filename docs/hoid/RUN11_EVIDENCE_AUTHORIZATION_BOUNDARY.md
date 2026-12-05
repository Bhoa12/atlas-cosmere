# Hoid IA Run 11 — Evidence authorization boundary

## Purpose

Define the provider-neutral boundary between retrieved source evidence and answer generation. This document is a design contract, not an implementation or proof of enforcement.

## Trusted inputs

The policy receives a host-created, immutable reading snapshot and evidence descriptors. A snapshot identifies:
- work and edition identifiers;
- the edition's navigation-manifest revision;
- the reader's completed-location cursor for that work;
- a monotonically changing progress revision.

An evidence descriptor identifies its work, edition, manifest revision, canonical location, source-record identifier, and content digest. It does not need to carry protected passage text into the policy layer.

## Authorization rules

1. **Fail closed.** Missing, malformed, ambiguous, stale, or contradictory identifiers produce abstention/rejection; never infer a chapter order from titles or compare chapter numbers across works.
2. **Per-work evaluation.** Every evidence item is checked against the matching work-and-edition snapshot. A multi-work answer is permitted only if every item independently passes; one failure rejects the whole candidate.
3. **Manifest binding.** A location is meaningful only under its exact edition and navigation-manifest revision. A changed manifest invalidates prior authorization until locations are remapped.
4. **Progress boundary.** Only locations at or before the host's completed cursor are eligible. A cursor that cannot be ordered in the same manifest is not eligible.
5. **No authority from retrieval.** Retrieval rank, provider claims, model output, or a cited identifier cannot grant reading permission or establish factual support.
6. **Separate questions.** Authorization answers “may this source be used?”; provenance validation answers “is this the source we claim?”; support review answers “does it substantiate this claim?” None substitutes for another.
7. **Revalidate at publication.** The host must compare the exact progress and manifest revisions used for authorization with current revisions in the same atomic publication operation. A mismatch prevents publication.
8. **Safe explanations.** A denial must not reveal the withheld fact, title, character, or future event. Return a generic boundary explanation and offer an allowed, spoiler-free alternative.

## Decision contract

The evaluator returns a closed result:
- `permit` with the exact authorized evidence IDs and snapshot revisions;
- `reject` for known out-of-scope evidence;
- `abstain` when identity, ordering, freshness, or provenance cannot be established.

No partial permit is returned for a multi-evidence candidate.

## Required synthetic tests

- Same-work evidence at the completed cursor is eligible; the next location is not.
- Same chapter number in another work is never treated as equivalent.
- Unknown work, edition, location, or manifest revision abstains.
- A manifest revision change invalidates a previously eligible location.
- Multi-work candidate with one unauthorized item is rejected atomically.
- Empty evidence cannot authorize a factual answer.
- Retrieval provider asserting “already read” cannot override the host snapshot.
- Progress changes after evaluation cause publication conflict.
- Denial messaging contains no withheld narrative facts.
- Reordering provider results does not change the decision.

## Catalog and copyright boundary

The user-provided Cosmere and Roshar bibliographies are catalog metadata only. They can identify known works for navigation and source discovery; they do not prove that EPUB bytes or any passage are available. Do not copy or upload full protected text. Any summaries must be original, source-backed, and limited to material actually accessible and authorized for the reader.

## Non-goals

This contract does not implement a database transaction, parse EPUBs, establish editorial truth, or connect a model/provider. Those require separate adapters and executable integration tests.
