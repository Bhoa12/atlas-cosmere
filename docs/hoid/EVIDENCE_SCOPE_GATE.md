# Evidence scope gate

The gate is a metadata-only, fail-closed check. It requires an evidence record to name its work, exact edition, verified boundary-map version, source, locator, evidence revision, and inclusive ordinal interval. The interval must end at or before the reader's explicit boundary.

An allow decision means only **scope-compatible**. It does not authenticate the source, prove a claim, establish that a locator is truthful, or replace a separate spoiler policy. Callers must obtain progress from the canonical snapshot and evidence metadata from a trusted catalog; do not let model-generated values establish either.

The gate deliberately does not infer chapter ordering from titles or EPUB position. Missing mappings, cross-edition evidence, malformed records, and accessor-bearing objects fail closed.

Synthetic test command (in an environment with Node's test runner):
`node --test src/hoid/core/evidenceScopeGate.test.mjs`
