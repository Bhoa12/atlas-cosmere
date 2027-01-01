# Generation-port adversarial envelope contract

## Audited dependency

- Dependency PR: #850
- Exact dependency SHA: `f726aff2ba351eaed61c7f24ff8cc81116209f09`
- Dependency status: open and unmerged.
- Harness source: this PR's `packages/hoid-core/generation-port-envelope-boundary.test.mjs`.

The workflow checks out the exact #850 commit into an isolated `deps/hoid-pr-850`
directory with credentials persistence disabled. It copies only this PR's test
file into that checkout and executes it there. It does not merge, cherry-pick,
vendor, or copy the dependency implementation into this PR's branch or main.
The test therefore exercises the exact unmerged implementation while preserving
the dependency boundary.

## Findings from source review

The pinned #850 implementation has three adversarial boundary gaps:

1. `generateCandidate({ port, request })` destructures its outer argument
   before validation. An accessor on `port` or `request` can execute before
   strict record checks.
2. It reads `port.generate` directly during validation. An accessor-backed
   provider method can execute or throw before provider-call error normalization.
3. `plainRecord` and `readExactRecord` perform proxy-sensitive reflection
   without consistently normalizing reflection trap exceptions into stable
   contract errors.

These are deterministic JavaScript boundary cases from the reviewed source,
not claims about a deployed provider or production exploitability. Tests use
synthetic values only.

## Required behavior

- Validate the outer invocation envelope as a plain data record before reading
  either field.
- Read the adapter method through an own data-property descriptor, not a
  property access that can invoke a getter.
- Catch reflection failures at each untrusted record boundary and return the
  stable validation code.
- Do not invoke the adapter when any envelope or descriptor check fails.

## Execution and interpretation

The workflow pins #850 at the exact SHA above and runs this harness against
that checkout. The initial result is expected to expose the known defects as
failing regression tests. A red result is an accurate security finding, not a
successful verification. The tests must pass against a reviewed corrected
dependency SHA before this boundary can be considered closed.

No private EPUB bytes, excerpts, summaries, embeddings, Q&A text, or provider
credentials are used. No dependency branch or PR is modified.
