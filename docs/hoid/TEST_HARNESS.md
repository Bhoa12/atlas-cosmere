# Hoid test harness

This repository currently has no configured test framework dependency. Hoid uses Node's built-in test runner so the domain layer remains independent of Expo, React Native, and AI vendors.

## Run locally

```bash
node --test scripts/hoid-test-runner.test.mjs
node scripts/hoid-test-runner.mjs
```

The runner recursively discovers `src/hoid/**/*.test.cjs`, sorts paths for deterministic execution, skips symbolic links, and exits non-zero if no Hoid tests exist. It does not silently report an empty suite as green.

## CI

The GitHub Actions workflow uses Node 22, read-only repository permissions, a bounded timeout, and concurrency cancellation. It can be started manually with workflow_dispatch. Pull-request path filters keep unrelated application changes out of this job.

## Scope and limitations

The smoke test verifies only that the harness itself is wired correctly. It is not evidence that EPUB parsing, source authentication, progress persistence, semantic spoiler detection, factual entailment, or atomic publication works. Those capabilities require their own tests and trusted adapters. Private EPUB bytes and extracted prose must never be added as fixtures.
