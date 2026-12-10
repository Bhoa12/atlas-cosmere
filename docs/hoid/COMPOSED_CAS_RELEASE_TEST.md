# Hoid composed CAS release regression

This suite composes the provider-neutral `answerWithSafety` coordinator with
`createInMemoryReleaseStore()`. It verifies the adapter contract at the point
where both components meet, rather than testing each component only in isolation.

## Scenarios

- A fully reviewed synthetic answer is released through the CAS store.
- A microtask advances/rewinds progress after the coordinator's final awaited
  progress read but before its synchronous release call. The CAS adapter must
  reject the stale snapshot and store no answer.

The second scenario deliberately targets the race that a final read alone
cannot close. It is a deterministic single-process regression test, not a
substitute for a multi-process database integration test.

## Run

```bash
node --test src/hoid/integration/composedCasRelease.test.cjs
```

All identifiers and answer text are synthetic. No EPUB data or narrative
content is used.
