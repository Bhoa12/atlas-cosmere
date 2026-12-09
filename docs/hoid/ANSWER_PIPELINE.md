# Hoid answer pipeline boundary

`runHoidAnswerPipeline` composes provider-neutral adapters in a fixed order:

1. Read verified reader progress and its revision.
2. Retrieve evidence; empty evidence aborts.
3. Validate evidence links.
4. Assess factual support.
5. Authorize source evidence against that progress.
6. Generate a draft only after those gates pass.
7. Validate the exact generated draft for both support and spoiler safety.
8. Re-read progress and discard the draft if its revision changed.

The final-draft validator is mandatory. Source-level spoiler clearance alone is insufficient because generation may introduce unsupported claims or reveal information not present in the authorized evidence. Its adapter must assess the actual draft text and return `safe_and_supported` only when both checks pass. Adapter exceptions and indeterminate results fail closed.

All adapters are injected. The function does not publish: `ready_for_host_publication` is a candidate for a host-side atomic publication operation, which must independently revalidate authorization and use idempotency/reconciliation.

This orchestration does not implement EPUB parsing, authenticate evidence, prove semantic entailment, or detect spoilers itself. Its safety depends on trusted adapters honoring their contracts. No private EPUB content or narrative fixtures are included.
