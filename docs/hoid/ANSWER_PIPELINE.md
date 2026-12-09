# Hoid answer pipeline boundary

`runHoidAnswerPipeline` composes provider-neutral adapters in a fixed order:

1. Read verified reader progress and its revision.
2. Retrieve evidence; empty evidence aborts.
3. Validate evidence links.
4. Assess factual support.
5. Authorize spoilers against that progress.
6. Generate a draft only after all gates pass.
7. Re-read progress and discard the draft if its revision changed.

All adapters are injected. Adapter exceptions become non-leaking abstention reason codes. The function does not publish: `ready_for_host_publication` is a candidate for a host-side atomic publication operation, which must independently revalidate authorization and use idempotency/reconciliation.

This orchestration does not implement EPUB parsing, authenticate evidence, prove semantic entailment, or detect spoilers itself. Its safety depends on trusted adapters honoring their contracts. No private EPUB content or narrative fixtures are included.
