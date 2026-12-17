# Reading Frontier Policy — adversarial hardening

The policy authorizes evidence only against an exact work, edition, manifest revision and unit ordinal. Cross-work grants are explicit; publication order and fictional chronology never imply permission.

## Additional fail-closed invariants

- The input envelope is allowlisted and accessor-free.
- Evidence and grant arrays must be bounded, dense arrays containing only indexed data properties. Sparse arrays are rejected because JavaScript iteration helpers such as `every()` skip holes.
- Cross-work grants must be unique by the tuple (work, edition, manifest revision). Conflicting duplicate grants are rejected rather than resolved by array order.
- Evidence identifiers must be unique within one decision.
- Empty evidence sets are not publishable.

## Trust boundary

This is deterministic authorization logic, not reader authentication or a semantic spoiler detector. The caller must obtain the cursor and grants from a trusted server-side session and a versioned dependency policy. Deserialize untrusted inputs as bounded JSON before calling this module. JavaScript Proxies remain outside the guarantees of in-process descriptor validation.

No private EPUB bytes, excerpts, chapter text, plot summaries or embeddings are stored here.
