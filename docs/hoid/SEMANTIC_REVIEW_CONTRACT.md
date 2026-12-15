# Semantic review decision contract

Status: provider-neutral validation contract; not a semantic classifier and not production proof of spoiler safety.

## Why this exists

A blanket boolean such as `true` does not prove that every generated claim was checked. This contract requires a separate result for every claim and binds the review to the complete evidence-ID set already attached to that claim.

## Approval rule

The review is accepted only when:
- schema version is supported;
- reviewer identity, version and decision ID are present;
- every claim appears exactly once;
- every claim's complete evidence set is accounted for;
- every cited evidence ID belongs to that claim;
- every claim is classified `supported` and `spoilerRisk: none`.

Any unsupported, uncertain, direct, indirect, cross-work or unknown spoiler classification rejects the complete answer. Missing or extra fields, accessors, duplicate IDs and malformed arrays also fail closed.

## Trust boundary

This module validates the shape and consistency of a review result. It does not establish that the reviewer is competent, independent, uncompromised or semantically correct. Production must authenticate reviewer provenance, bind the decision to a digest of the exact claim/evidence payload, retain an audit record, and treat reviewer outage as abstention. The caller must still revalidate progress and publish transactionally.

## Run

```sh
node --test src/hoid/runtime/semanticReviewContract.test.cjs
```

No provider SDK, private EPUB data, copyrighted excerpts or narrative facts are included.
