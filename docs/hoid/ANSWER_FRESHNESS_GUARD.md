# Hoid answer freshness guard

`checkAnswerFreshness` is a publication-time guard for responses that have already passed structural and evidence checks.

It compares the response's `requestId` and `progressRevision` with the active request context. A mismatch means the result must be discarded, not displayed or cached as the current answer.

## Required call order

1. Resolve the current reader checkpoint and its revision.
2. Retrieve and authorize evidence under that checkpoint.
3. Generate and structurally validate the answer.
4. Call `checkAnswerFreshness` immediately before publication.
5. Render only when the result is `{ current: true }`.

A progress revision must change whenever the reader checkpoint or spoiler-relevant policy context changes. Request IDs must be unique per active query. The guard does not cancel provider work, validate evidence, or establish spoiler safety; it only prevents stale output from being published.

## Fail-closed behavior

Missing or blank identifiers return `invalid-context`. A different request returns `stale-request`; a changed reader revision returns `stale-progress`. Callers must discard the answer for every non-current result.

## Validation status

The repository currently has no test/typecheck script in `package.json`. Add executable unit coverage when a test runner is introduced, including malformed inputs, request mismatch, progress mismatch, and exact-match acceptance. No private EPUB content is needed for these tests.
