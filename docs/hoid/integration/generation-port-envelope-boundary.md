# Generation-port adversarial envelope contract

## Audited dependency

- PR: #850
- Head SHA reviewed: `f726aff2ba351eaed61c7f24ff8cc81116209f09`
- Base SHA: `0bc019f1f98906f24aac7ebc3a9f658e42022f94`
- Dependency status: open, unmerged, not present in this main-based branch.

This harness does not copy, vendor, import from, or pretend to integrate PR #850.
Its tests are explicitly skipped while `packages/hoid-core/generation-port.mjs`
is absent. Once the dependency is present in the checked-out tree, the tests
exercise the real module.

## Findings from source review

The current PR #850 implementation has three adversarial boundary gaps:

1. `generateCandidate({ port, request })` destructures its outer argument before
   validation. An accessor on `port` or `request` can execute before the
   function applies its strict record checks.
2. It reads `port.generate` directly during validation. An accessor-backed
   provider method can execute or throw before the provider-call error
   normalization block.
3. `plainRecord` and `readExactRecord` perform proxy-sensitive reflection
   without consistently normalizing reflection trap exceptions into stable
   contract errors.

These are not claims about a deployed provider or production exploitability;
they are deterministic JavaScript boundary cases visible from the reviewed
source. The tests use synthetic values only.

## Required behavior

- Validate the outer invocation envelope as a plain data record before reading
  either field.
- Read the adapter method through an own data-property descriptor, not a
  property access that can invoke a getter.
- Catch reflection failures at each untrusted record boundary and return the
  stable validation code.
- Do not invoke the adapter when any envelope or descriptor check fails.

## Execution

```sh
node --test packages/hoid-core/generation-port-envelope-boundary.test.mjs
```

On this main-based branch the three dependency-specific tests are expected to
be skipped, not passed. A skipped result is not evidence that PR #850 is safe.
The contract becomes executable against the real implementation only after
the dependency is independently integrated into the checked-out tree.

No private EPUB bytes, excerpts, summaries, embeddings, Q&A text, or provider
credentials are used.
