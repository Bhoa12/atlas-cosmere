# Hoid IA — answer safety kernel

## Purpose

The answer safety kernel is the application-owned trust boundary between reading
progress, source retrieval and any language-model provider. The domain module
imports no SDK, network client, model package or database driver.

A provider is a generation adapter only. It cannot grant access to evidence,
change a reader's progress, define cross-work prerequisites or authorize spoilers.

## Provider-neutral contracts

- \`HoidProgressPort\` reads a revisioned snapshot.
- \`HoidProgressTrustPort\` authenticates that snapshot against the progress authority.
- \`HoidEvidenceRetrievalPort\` returns candidate original summaries or metadata.
- \`HoidEvidenceTrustPort\` authenticates the editorial approval receipt and binds it
  to the exact summary and source fingerprints.
- \`HoidGenerationPort\` receives only evidence that passed every preceding gate.
- \`HoidClaimVerificationPort\` checks semantic support without retrieving more
  evidence or widening the supplied set.

The evidence-trust adapter is an internal authority, not a model/provider.
It must authenticate the complete unlock policy as well as the summary and
source binding. In particular, it must reject a candidate whose
`unlockRequirements` list has been removed, shortened, reordered outside the
canonical representation, or replaced after editorial approval.

Evidence is accepted only when:
- its work ID exists in the canonical bibliography;
- its edition and navigation fingerprint resolve to an exact inspected chapter
  document in \`verifiedChapterDocuments\`;
- its source fingerprint equals that chapter's registered SHA-256;
- its summary fingerprint equals the SHA-256 of the exact normalized summary text;
- its editorial bundle and approval-receipt fingerprints are well-formed and the
  evidence-trust adapter authenticates the associated approval;
- every cross-work unlock prerequisite refers to a catalogued work.

Only \`original-summary\` and \`metadata\` are accepted. Raw EPUB passages are not
part of this contract.

## Provider egress minimization

The generator and semantic verifier receive deliberately reduced projections.
They do not receive the internal evidence record.

The generator receives only:
- the user query and requested intent;
- request-scoped opaque aliases (`e0`, `e1`, ...) with content kind and
  original-summary/metadata text.

The claim verifier receives only:
- claim ID, claim text and the same opaque evidence aliases;
- opaque evidence aliases and evidence text.

Internal evidence IDs are never sent to either adapter. Returned aliases are
resolved back to internal evidence identities only inside the kernel, after the
provider response has passed shape validation.

Neither adapter receives:
- source work IDs or chapter numbers;
- edition IDs, navigation hashes or source-document fingerprints;
- summary, editorial-bundle or approval-receipt fingerprints;
- cross-work unlock requirements;
- progress revisions, chapter positions or cursor identities.

The kernel retains the complete authorized evidence internally for spoiler checks,
semantic-verification binding and final source attribution. The minimized
projections are newly allocated and frozen; adapters cannot mutate the internal
records through shared object references.

This is an egress boundary, not a substitute for authorization: only evidence
that has already passed source, progress and editorial checks is projected.

## Request lifecycle

1. Validate the query and intent.
2. Read and authenticate a progress snapshot; reject unknown work IDs or malformed
   chapter positions.
3. Retrieve candidate evidence without exposing it to the generator.
4. Validate the source-document allowlist, summary fingerprint and editorial
   metadata.
5. Filter each candidate against its source chapter and every cross-work
   prerequisite. If nothing remains, do not call the generator.
6. Authenticate each eligible evidence record through the editorial trust port.
7. Send only that immutable, authorized evidence set to the provider adapter.
8. Require every generated claim to cite only evidence IDs supplied to that exact
   generation call.
9. Ask the independent claim-verification port to verify semantic support for every
   claim against that exact evidence set. Missing, unsupported, uncertain or
   mismatched verdicts reject the whole draft.
10. Re-read and re-authenticate progress. If its revision or chapter positions
    changed, discard the draft.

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
- \`provider-failed\`, \`verification-unavailable\`, \`unsafe-output\`: do not
  release generated text.

Callers should map these statuses to short, spoiler-safe user messages. They must
not turn a blocked status into a hint about the existence or content of later events.

## Production authority and exact-unit limitation

This module is an isolated contract prototype, not the production narrative
answer path. Its compact `readThrough` model uses numeric chapter labels and
therefore cannot represent every edition-specific ambiguity or exact-unit
boundary safely on its own.

The production answer authority remains the signed exact-unit path:

`HoidTrustedConversationComposition` →
`HoidTrustedExactUnitAnswerHost` →
`HoidExactUnitEvidenceRuntime` →
`HoidTrustedConversationGatewayV3` →
`HoidTrustedConversationScreenPort`.

That path validates signed claim packages and three separate edition-bound
references for every evidence item: source, first safe appearance and unlock.
It evaluates those references against the exact-unit cursor ledger, then
revalidates progress and the signed trust registry before presentation.

Do not wire this numeric-chapter prototype into `HoidScreen`, and do not replace
the exact-unit runtime with it. Any future production convergence must first
adopt the exact-unit chapter references and cursor authorization used by the
existing trusted host. In particular, a visible chapter number is not a unique
identity when an edition contains duplicate labels.

## Deliberate integration boundary

This module defines the orchestration contract but is not yet wired to the
production screen or a concrete adapter. In particular, the progress trust,
editorial evidence trust and semantic claim-verification ports must be implemented
using the existing authenticated cursor, editorial-review and claim-integrity
authorities before this kernel can be enabled in production.

A source fingerprint proves that a specific source document was inspected; it
does not by itself approve a summary. The editorial trust port must authenticate
the approval receipt and bind it to the summary fingerprint. Likewise, a citation
proves provenance and eligibility, not entailment; the claim-verification port
must independently assess whether the evidence actually supports the statement.

## Tests

\`answerSafetyKernel.test.ts\` covers:
- source-document and summary fingerprint verification;
- canonical bibliography and cross-work unlock enforcement;
- progress authentication and change detection;
- editorial receipt rejection before generation;
- claims citing only the exact authorized evidence set;
- semantic-support verdicts and explanation/recommendation intent;
- fail-closed behavior for unavailable adapters and malformed outputs.

No private EPUB, XHTML, extracted passage, secret or provider credential belongs in
this module, its tests or this documentation.
