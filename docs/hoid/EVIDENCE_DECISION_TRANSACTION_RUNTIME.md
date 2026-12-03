# Evidence decision transaction runtime

This module implements the orchestration seam described by the evidence decision transaction contract.

## Boundary

`executeEvidenceDecision` is provider-neutral. It receives ports for host snapshot capture, authorization, generation, claim verification, freshness, and clock access. It does not import a provider SDK, reader UI, EPUB parser, or narrative catalogue.

The host must implement `authorize` using the canonical manifest resolver, source-access receipts, provenance checks, and spoiler policy. The provider receives only the approved evidence bundle. The verifier must reject malformed output and retain only claims whose complete evidence dependencies are approved.

## Safety behavior

- Invalid, missing, expired, or unauthorized snapshots fail closed.
- Provider errors do not trigger factual fallback prose.
- Duplicate approved evidence IDs are rejected.
- Freshness is checked after generation and verification, immediately before returning displayable claims.
- A stale/expired decision returns `retry-required` without claims.
- A partial result is possible only when the verifier returns a strict subset of provider claims.

## Host obligations and limitations

This module does not itself make an immutable snapshot, cryptographically bind source receipts, inspect claim truth, or render UI. The host owns those guarantees and must ensure `isCurrent` checks the complete invalidation token/generation (progress, manifest, source receipts, and spoiler-policy revision). The returned result must not be cached or rendered after that check; the renderer should perform its own immediate freshness gate if there is an asynchronous gap.

Tests use synthetic records only. No private EPUB passage is read or embedded.
