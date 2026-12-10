# Hoid test harness

The repository has no third-party test-runner dependency. The canonical command is:

```bash
node scripts/hoid-test-runner.mjs
```

The runner recursively discovers regular files named `*.test.cjs` below
`src/hoid`, sorts them deterministically, skips symbolic links, and invokes
each file in a separate Node.js test process. A missing test suite is an error
(exit code 2), not a successful empty run.

The discovery implementation is tested separately:

```bash
node --test scripts/hoid-test-runner.test.cjs
```

Tests must use synthetic fixtures. Private EPUB contents, extracted passages,
and copyrighted full-text material must never be committed as fixtures.
The smoke test only verifies runtime capabilities; it does not claim that
spoiler policy, source ingestion, semantic grounding, or atomic publication
have been validated end to end.

GitHub Actions runs on relevant pull requests and pushes to main. It uses
read-only repository permissions and Node.js 22.
