# Run 495 — Reject empty claim batches

## Finding
The claim spoiler gate accepted an empty array and returned `allowed` with no claim IDs. Although this did not expose a claim, it represented a successful authorization for a request with no content and made callers' handling ambiguous.

## Change
- Reject empty claim batches as `invalid-input`.
- Add a regression test asserting the empty batch cannot produce an allowed decision.
- Preserve the existing fail-closed behavior for hostile object inputs.

## Security boundary
This gate evaluates unlock positions only. It does not establish editorial truth, source availability, edition identity, or EPUB access. Those checks remain upstream in trusted host services. No provider, network, private EPUB, or protected passage is involved.

## Validation
The regression test is committed but has not been executed in this run. CI must validate the final branch head.
