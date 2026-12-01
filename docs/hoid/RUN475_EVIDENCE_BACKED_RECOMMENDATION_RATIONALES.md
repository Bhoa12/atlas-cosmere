# Run 475 — Evidence-backed recommendation rationales

## Purpose

Add a deterministic explanation layer between the evidence-authorized recommendation bridge and future presentation code. The layer explains why an already-authorized recommendation was selected without generating new narrative claims.

## Contract

`buildHoidInvestigationRecommendationRationales` consumes three process-local projections:

- the trusted topic-coverage projection for one subject and exact progress/book scope;
- the trusted priority plan derived from that coverage and explicit request-local interests;
- the trusted recommendation result emitted by the evidence-authorized bridge.

The output is a metadata-only rationale:

- selection basis: explicit-interest weight, deterministic score and reason codes;
- prior exploration: recorded topics in the same domain and exact scope;
- remaining coverage: pending topic names and counts;
- evidence provenance: approved claim ID, evidence IDs and canonical source citations already returned by the bridge.

The rationale contains no generated explanation text, subject label, EPUB content, question, answer prose or provider output. Presentation may localize the reason codes, but must not turn them into additional factual claims.

## Trust boundary

The bridge now brands ready recommendation results in a process-local WeakSet. The rationale builder rejects cloned or serialized coverage, priority plans and recommendation results. It also checks that all three projections agree on subject fingerprint, progress revision and scope fingerprint, and that every recommendation exactly matches one priority and one remaining topic in the coverage projection.

A serialized rationale is descriptive UI data only. It cannot be fed back as authority to the evidence runtime. Any subsequent narrative answer must independently pass the current progress, edition-bound evidence and spoiler-dependency checks.

The recommendation bridge currently receives its renderer through an interface. The production composition root must supply the actual local `HoidEvidenceRuntime.renderApprovedClaimById` method; the interface itself does not yet prove runtime-instance identity. Synthetic test renderers are test fixtures only. Before the production editorial registry is populated or recommendation UI is activated, a follow-up hardening step must bind the bridge to a locally created runtime capability rather than trusting an arbitrary injected object.

## Epistemic limits

- A recorded topic means a completed investigation was registered with canonical answer citations; it does not mean the topic is exhaustively understood.
- An explicit-interest weight expresses a request-local preference, not objective importance.
- A priority score orders gaps; it does not measure truth, source quality or narrative significance.
- Evidence citations establish provenance and unlock metadata; they do not automatically prove semantic entailment for every sentence.
- If the bridge abstains, the rationale output contains no recommendation item.

## Validation

The dedicated Run 475 workflow executes:

- investigation coverage regressions;
- investigation prioritization regressions;
- evidence-authorized recommendation bridge regressions;
- recommendation rationale regressions;
- strict TypeScript for the affected contracts;
- `git diff --check`.

All narrative fixtures are synthetic and use catalogue/manifest metadata. This run does not inspect private EPUB passages, add Cosmere facts, populate the production editorial registry, or commit copyrighted source text.

## Isolation

- Branch: `feat/hoid-ia-core-run475`
- Base: `feat/hoid-ia-core-run474`
- Starting commit: `c76fa1a7ed6058e86b6a851196c493bd303da38e`
- No merge, auto-merge or writes to `main` or earlier branches.
