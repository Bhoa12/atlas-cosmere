# Multi-work authorization: array input boundary

The multi-work progress gate accepts a bounded, dense plain array of candidates. It snapshots array entries through own data-property descriptors instead of iterating caller-controlled arrays. Accessor-backed indices, sparse arrays, custom array properties (including a custom iterator), proxies that fail inspection, and oversized arrays are rejected atomically.

This prevents authorization from executing candidate-provided getters or iterator code and ensures the set of checked candidates cannot change during iteration. The returned result remains identifiers and reason codes only.

This is input-shape hardening, not source authentication, semantic spoiler detection, factual entailment, or atomic publication. Progress and manifest values still require trusted upstream verification. Tests are synthetic and contain no narrative-derived data.
