# Hoid IA answer release gate

`evaluateAnswerCandidate` is a provider-neutral, fail-closed pre-publication check.

## Trust boundaries

- Provider output is untrusted. A provider cannot set `verified` or `provenanceVerified`; those fields must be produced by host-side verification.
- Evidence section ordinals must come from an authenticated canonical manifest.
- Progress is scoped by work. Evidence is rejected if its work has no progress record or lies beyond `completedThrough`.
- A progress revision mismatch rejects the candidate.
- Every claim must have at least one verified evidence reference.

## Limitations

This pure function is not a substitute for the host's atomic publication lease. The caller must re-check the progress revision and publish in one atomic host operation. It does not retrieve EPUB passages, establish factual truth, or infer chapter coordinates. It does not yet validate edition/manifest revision equality between evidence and progress; that must be added once those fields are supplied by the canonical evidence contract.

## Tests

`evaluateAnswerCandidate.test.ts` covers the completed boundary, spoiler rejection, stale progress, missing evidence, and unverified claims. The repository currently has no configured test runner, so these tests have not been executed. With a compatible TypeScript-aware Node test setup, run the file using the project's chosen test runner after adding it to the scripts.
