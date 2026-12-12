# Claim-to-evidence contract

The claim boundary validates structural traceability after generation and before a response can be considered for publication.

Each claim has a stable ID, non-empty text, a classification (fact, inference, or hypothesis) and references to evidence IDs. Every reference must exist in the already-authorized evidence batch and match its authorization receipt. Duplicate claims and duplicate references are rejected. Inferences require at least two distinct evidence records.

This contract deliberately does not claim semantic entailment: a cited source may still fail to support the wording. A separate semantic evaluator must verify entailment and spoiler dependencies. Hypotheses remain explicitly classified and must never be presented as established facts.

Tests use synthetic evidence only. No private EPUB content or narrative excerpts are stored in this module.
