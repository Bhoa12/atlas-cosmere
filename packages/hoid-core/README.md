# Hoid core policy primitives

Provider-neutral modules in this directory contain deterministic domain logic. They must not import LLM SDKs, vector database clients, HTTP frameworks, or EPUB parsing libraries.

Current primitive:
- source-access-policy.mjs: fail-closed eligibility decision from trusted reader progress, source scope, publication status, and quarantine metadata.

Run the standalone policy tests with:

    node --test packages/hoid-core/source-access-policy.test.mjs

See docs/hoid/SOURCE_ACCESS_AND_QUARANTINE.md for the trust boundary and production integration requirements.
