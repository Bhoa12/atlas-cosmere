# Hoid IA Run 418 — reader-facing epistemic explanation guide

## Objective

Make the epistemic classifications already attached to trusted answer segments understandable to the reader. The guide explains what each label means without generating new narrative content or changing the answer.

## Contract

- `projectHoidEpistemicGuideForDisplay` accepts only an answer envelope branded by the canonical local projector.
- It validates that the five epistemic counters are closed, non-negative integers and sum exactly to the segment count.
- It emits fixed Spanish labels and fixed explanations in a deterministic order.
- Categories with a zero count are omitted.
- The guide is omitted for unsegmented answers or invalid/unbranded values.
- The returned projection is deeply immutable.

## Epistemic wording

- Evidence-backed assertion: reviewed editorial claim linked to exact evidence; traceability is not absolute certainty.
- Editorial interpretation: explanatory reading, not an expressly confirmed fact.
- Editorial theory: unconfirmed hypothesis; citations show its context and do not prove its conclusion.
- Reader recommendation: reading guidance, not a canon assertion.
- Unclassified: legacy claim without explicit epistemic metadata; it is not upgraded to fact.

## Security and spoiler boundaries

The guide receives no question, provider payload, claim text, claim IDs, evidence IDs, chapter locators, unlock thresholds, EPUB content or private source handles. It reads only the count summary from a locally branded answer envelope.

It does not authorize claims, widen book scope, change reading progress, unlock evidence, or alter the transitive spoiler dependency gate. Existing per-segment chapter citations remain the only visible source trace.

The text is fixed in local code; providers cannot author or alter labels, counts or definitions. A copied or JSON-restored envelope loses its runtime brand and is rejected.

## Validation

Synthetic tests cover all five categories, omission of zero-count categories, unsegmented answers, forged and JSON-restored envelopes, deep immutability, and absence of narrative text/internal identifiers from the guide.

The workflow runs the guide, envelope, epistemic-classification and exact-unit projection regressions, plus strict TypeScript and `git diff --check`.

No private EPUB body, XHTML, passage, summary, locator or narrative claim is added or uploaded.