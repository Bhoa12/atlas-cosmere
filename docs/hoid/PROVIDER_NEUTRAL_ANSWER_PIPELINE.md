# Provider-neutral answer pipeline

`runAnswerPipeline` is the orchestration seam for Hoid. It accepts injected stages rather than importing a model SDK, retriever, database, or transport.

## Required order

1. Resolve the request context and authoritative progress revision.
2. Retrieve candidate evidence.
3. Authorize evidence against the reader's per-work/edition boundary.
4. Draft claims using only the authorized evidence.
5. Validate claim/evidence linkage.
6. Validate work scope.
7. Validate semantic support.
8. Publish atomically against the captured progress revision.

Every dependency must return `{ ok: true, ... }` to proceed. Empty authorized evidence, malformed stage results, rejection, or an exception stops the pipeline. No partial answer is returned.

## Host obligations

- `authorizeEvidence` must perform the applicable spoiler and source authorization; this orchestrator does not infer chapter maps.
- The claim validators must be wired to the established contracts and a semantic support checker.
- `publishAtomically` must compare the authoritative progress revision and release the response in one transaction/CAS boundary. A separate freshness read is insufficient.
- Provider adapters must not bypass this orchestrator or publish directly.

## Limits

This is an orchestration contract, not proof that the host has wired trustworthy implementations. Tests use synthetic dependencies and do not read private EPUBs, verify edition maps, or establish semantic entailment.
