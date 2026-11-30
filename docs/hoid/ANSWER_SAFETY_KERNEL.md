# Hoid IA — answer safety kernel

## Purpose

The answer safety kernel is the application-owned trust boundary between reading
progress, source retrieval and any language-model provider. It is provider-neutral:
the domain module imports no SDK, network client, model package or database driver.

A provider is a text-generation adapter only. It cannot grant access to evidence,
change a reader's progress, define cross-book prerequisites or authorize spoilers.

## Contracts

- \`HoidProgressPort\` supplies a trusted, revisioned reading snapshot.
- \`HoidEvidenceRetrievalPort\` returns candidate metadata and original summaries.
- \`HoidGenerationPort\` receives only evidence that passed the local progress gate.
- \`runHoidAnswerSafetyKernel\` validates the provider output and returns claims
  with source-work and chapter references.

Evidence records require a SHA-256 fingerprint of the inspected source document,
a source work/chapter, an explicit content kind and cross-work unlock requirements.
Only \`original-summary\` and \`metadata\` are accepted. Raw EPUB passages are not
part of this contract.

## Request lifecycle

1. Validate the query and intent.
2. Read and freeze a trusted progress snapshot.
3. Retrieve candidate evidence without exposing it to the generator.
4. Validate evidence identities, fingerprints, content kinds and requirements.
5. Filter every candidate against its source chapter and every cross-work
   prerequisite. If nothing remains, do not call the generator.
6. Send only the authorized evidence to the provider adapter.
7. Re-read progress. If its revision or positions changed, discard the draft.
8. Require every generated claim to cite one or more evidence IDs from that exact
   authorized set. Reject the entire draft if any claim is malformed, unsupported
   or changes the requested intent.

The progress comparison also checks positions, so a defective store cannot reuse a
revision while silently changing chapter values.

## Failure semantics

The kernel returns bounded statuses rather than attempting to repair missing data:

- \`invalid-progress\`, \`progress-unavailable\`: no answer is generated or released.
- \`invalid-evidence\`, \`evidence-unavailable\`, \`insufficient-evidence\`:
  no unsupported answer is generated.
- \`blocked-by-progress\`: candidates exist, but none is unlocked; the provider is
  not called and no future work/chapter details are returned.
- \`progress-changed\`: discard the provider draft.
- \`provider-failed\`, \`unsafe-output\`: do not release generated text.

Callers should map these statuses to short, spoiler-safe user messages. They must not
turn a blocked status into a hint about the existence or content of later events.

## Deliberate scope limits

This first kernel validates evidence-level prerequisites and provider output
citations. It does not claim semantic entailment: a citation proves provenance and
eligibility, not that the claim is logically supported by the cited summary.
A later independent claim-verification adapter should assess entailment while
remaining downstream of this gate. It must not be allowed to widen the authorized
evidence set.

The kernel is not yet wired to the production screen or an LLM adapter. That
integration must preserve the order above and keep the progress store as the sole
reading-progress authority.

## Tests

\`answerSafetyKernel.test.ts\` covers:
- filtering locked and cross-work evidence before generation;
- rejecting untrusted progress and malformed or duplicate evidence;
- requiring provider claims to cite only supplied evidence;
- enforcing explanation/recommendation intent;
- discarding answers after a progress revision or position change;
- refusing generation for empty evidence and bounding adapter failures.

No private EPUB, XHTML, extracted passage, secret or provider credential belongs in
this module, its tests or this documentation.
