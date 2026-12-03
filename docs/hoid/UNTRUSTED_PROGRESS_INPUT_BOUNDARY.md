# Untrusted progress input boundary

`evaluateUntrustedBookProgress` is the defensive boundary for progress and evidence values received from UI/provider-facing code. It delegates policy decisions to `evaluateBookProgress`; it does not authenticate the canonical manifest, retrieve EPUB content, or prove factual support.

## Accepted shape

Both values must be plain records (ordinary or null prototype), with exactly the expected enumerable own data properties. Accessors, custom prototypes, extra/symbol keys, arrays, and reflection failures are rejected as `malformed-input`. Descriptor inspection is used so getters are never invoked.

Missing progress remains distinct from malformed input: pass `null`/ `undefined` for no progress; a supplied but malformed object is rejected.

## Trust boundary

This protects against accidental or adversarial object shapes crossing the application boundary. It is not a substitute for host-owned progress state, authenticated manifests, spoiler filtering, evidence retrieval, or atomic publication. The evaluator's ordinal must still come from a trusted edition-specific canonical manifest.

## Synthetic regression cases

The companion test covers plain valid data, getter non-execution, custom prototypes, extra keys, throwing proxy reflection, and malformed progress. Tests follow Vitest conventions and require the repository's test runner to be configured before execution.
