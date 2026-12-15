# Semantic review decision contract

Status: provider-neutral validation contract; not a semantic classifier or production proof of spoiler safety.

## Exact-payload binding

The caller computes `createReviewPayloadDigest(claims)` before sending a claim/evidence payload to the reviewer. The reviewer must return that SHA-256 digest unchanged in `payloadDigest`. Validation recomputes the digest from the exact claim IDs and ordered evidence IDs supplied to the gate. Any changed claim, evidence reference, or ordering invalidates the decision.

The digest uses a versioned domain separator (`hoid-semantic-review-v1`) and a deterministic JSON representation of the normalized ordered claim/evidence tuples. It binds identifiers and evidence membership, not the truth of the narrative content. The caller must ensure the evidence IDs themselves resolve immutably to content-addressed evidence records.

## Approval rule

The review is accepted only when:
- schema version is supported;
- reviewer identity, version and decision ID are present;
- the payload digest is a valid SHA-256 hex digest and matches the current payload;
- every claim appears exactly once;
- every claim's complete evidence set is accounted for;
- every cited evidence ID belongs to that claim;
- every claim is classified `supported` and `spoilerRisk: none`.

Any unsupported, uncertain, direct, indirect, cross-work or unknown spoiler classification rejects the complete answer. Missing or extra fields, accessors, duplicate IDs and malformed arrays also fail closed.

## Trust boundary

A matching digest prevents accidental or malicious reuse of a decision for a changed claim/evidence-ID envelope. It does **not** authenticate the reviewer, prove reviewer independence, establish semantic correctness, or bind evidence IDs to immutable evidence bytes. Production must authenticate reviewer provenance, resolve evidence IDs to immutable content digests, retain an audit record, and treat reviewer outage as abstention. The caller must still revalidate progress and publish transactionally.

## Validation

```sh
node --test src/hoid/runtime/semanticReviewContract.test.cjs
```

No provider SDK, private EPUB data, copyrighted excerpts or narrative facts are included.
