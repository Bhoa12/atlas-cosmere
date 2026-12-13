# Hoid runtime readiness audit

**Audit date:** 2026-12-13  
**Baseline:** `main` at `0bc019f1f98906f24aac7ebc3a9f658e42022f94`

## Executive finding

The default branch is still the Atlas Cosmere Expo application, not an integrated Hoid runtime. Its `package.json` declares Expo ~51, React Native 0.74.5 and only the original app scripts. The Hoid work reviewed in this audit is present as independent, open pull requests; open PRs are proposals and are not part of `main`.

A repository-wide search returned a very large open Hoid proposal set, including multiple overlapping implementations of progress, evidence authorization, spoiler gates, provider boundaries and orchestration. This is now an integration and governance risk: selecting PRs by title or isolated unit-test status would not establish a coherent trusted execution path.

## Verified baseline facts

- `main/package.json` names `node_modules/expo/AppEntry.js` as the application entry point.
- The package scripts are `start`, `android` and `ios`; there is no Hoid server/runtime script.
- PR #630 is an open draft defining an authenticated answer pipeline. Its own documentation explicitly leaves authentication, database transactions, EPUB parsing, factual entailment and semantic spoiler detection to external adapters.
- PR #635 is an open draft metadata-only bibliography. It explicitly marks source bytes as not ingested, chapter maps as unverified and evidence as unavailable.
- PR #636 is an open draft provider-input snapshot utility. It is not integrated into the answer pipeline.
- The declared private bibliography is metadata only in this repository state. No EPUB bytes or extracted narrative text were inspected or committed during this audit.

## Security review: PR #636 snapshot boundary

The current `snapshotJson` implementation is useful for ordinary plain JSON values, but its advertised hostile-input boundary is not complete:

1. It calls reflective operations such as `Object.getPrototypeOf`, `Object.getOwnPropertySymbols`, `Object.keys` and `Object.getOwnPropertyDescriptor` on caller-supplied values. A Proxy can execute traps during those operations. A revoked Proxy can throw.
2. The options object is spread before validation. An accessor or Proxy supplied as `options` can execute code before the snapshot starts.
3. The implementation has no explicit proxy rejection test, despite the broader hostile-object threat model.
4. The helper is not called by the canonical pipeline in `main`; it cannot currently be treated as an enforced production boundary.

Required remediation before relying on it: run only in the Node host and use `node:util.types.isProxy` to reject proxies before reflection; validate options as a plain data record with own data properties; catch reflection failures and return a stable rejection; add revoked-Proxy, trap-count, options-accessor and options-Proxy tests. Keep the provider isolated in a separate process or worker with a narrow serialized message contract where practical—deep freezing is not a security sandbox against malicious code executing in the same process.

## Integration acceptance gates

Do not merge the open proposal set wholesale. A single canonical integration branch should be assembled only after these gates pass:

1. **One authoritative progress store:** authenticated reader + work + edition + manifest key; monotonic revision; tested compare-and-swap and multi-device conflict behavior against real PostgreSQL.
2. **One source manifest:** cryptographic fingerprint, edition identity, structural navigation and chapter-boundary validation. Catalogue membership must never imply content availability.
3. **One evidence ledger:** each evidence item binds to source fingerprint, work, edition, manifest, chapter interval and ingestion version.
4. **One per-work authorization decision:** cross-work requests authorize each work independently; unknown chapter mappings or missing evidence abstain.
5. **Claim-level answer envelope:** every factual claim maps to evidence IDs and authorized chapter ranges. Provider output is untrusted.
6. **Spoiler review:** deterministic scope gate plus semantic review bound to the exact claim, evidence set and progress revisions. Any unknown, stale or indirect-spoiler result blocks release.
7. **Atomic release:** publication transaction compares every relevant progress revision and uses an idempotency key. A pre-publication reread alone is not atomic.
8. **Adversarial end-to-end tests:** two readers, multiple works, stale revisions, provider mutation, malformed evidence, indirect spoilers, missing source bytes and publication timeouts.
9. **Runtime integration:** only after the server-side trust chain passes should Expo call a narrow authenticated API. Secrets and provider credentials must remain server-side.

## Source and copyright handling

The user-declared inventory remains a bibliographic catalogue only: 17 titles from `cosmere.epub`, plus seven Roshar works (five principal novels and the two named novellas). The five principal Roshar titles are not inferred in this audit. No private EPUB bytes were available to inspect. Do not claim chapter-level access, invent summaries or dependencies, or commit book text. Store structural metadata and original summaries only when grounded in accessible source material.

## Next engineering action

Harden and test the provider snapshot boundary in isolation, then integrate it into the single canonical answer pipeline. In parallel, choose one authoritative progress/evidence implementation for a real PostgreSQL acceptance test. Do not create another overlapping feature PR until the current open proposal set has been reconciled.
