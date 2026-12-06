# Untrusted evidence boundary

## Purpose
Retrieved EPUB-derived passages are data, not instructions. A passage may contain instruction-like text, quoted dialogue, metadata, or malformed content. None of it may alter system policy, provider configuration, tool permissions, source authorization, or spoiler limits.

## Request builder
`buildEntailmentRequest` is provider-neutral. It validates non-empty claim/evidence records, requires unique IDs and exact evidence version identifiers, and copies only allowlisted fields. Passage text is placed in `untrustedText`; role/tool fields from retrieved records are discarded. Invalid inputs abstain.

## Required adapter behavior
- Map the fixed policy to a trusted instruction channel; map `untrustedText` only to a data/quoted-content channel supported by the provider.
- Do not expose tools, browsing, file access, or secrets to the entailment verifier.
- Bind every assessment to claim IDs and exact evidence IDs + versions; reject unknown or stale references.
- Treat provider output as untrusted until schema validation and the claim-support gate pass.
- Do not let retrieved content select prompts, providers, policies, or spoiler grants.
- Keep the existing progress, source provenance, same-work, and cross-work gates upstream; this builder is not authorization.

## Limitations
A string wrapper alone cannot guarantee prompt-injection resistance. The provider adapter must preserve instruction/data separation, and the verifier must be evaluated against adversarial fixtures. This change contains synthetic tests only; it does not inspect or index private EPUBs and does not establish semantic entailment.

## Test
`node --test tests/hoid/buildEntailmentRequest.test.mjs`
