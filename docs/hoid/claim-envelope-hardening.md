# Claim envelope structural hardening

## Purpose
Validate model-produced claim envelopes before evidence-policy evaluation.
This provider-neutral module does not retrieve, summarize, or publish content.

## Invariants
- Claim and evidence arrays must be dense.
- Policy-bearing records must be plain data records.
- Accessor-backed fields are never invoked.
- Unknown claims cannot carry evidence payloads.
- Evidence identifiers are non-empty strings; chapter indexes are non-negative safe integers.
- Reflection failures fail closed.
- Results contain only a decision code and claim count.

## Security boundary
This is not a JavaScript sandbox. Proxy reflection traps can execute; exceptions
are caught and converted to denial. Inputs must originate from a trusted
server-side composition boundary. This validator does not authenticate readers,
authorize sources, check progress, or replace transactional publication.

## Test
`node --test packages/hoid-core/claim-envelope-hardening.test.mjs`

No EPUB bytes, passages, summaries, or embeddings are stored.
