# Claim-support gate

## Purpose
This provider-neutral boundary prevents publication of factual claims unless a trusted upstream entailment assessment marks each claim as supported by evidence that has already passed source, progress, and spoiler authorization.

## Contract
- Input assessments contain opaque claim IDs, a closed verdict (`supported` is the only permitting value), and one or more evidence IDs.
- Every referenced evidence ID must belong to the already-authorized evidence set.
- Empty evidence, duplicate claim IDs, malformed data, unsupported/uncertain verdicts, or unrecognized evidence fail closed.
- The result contains identifiers only; it does not carry narrative passages or generate prose.
- A single failed claim rejects the complete assessment batch; callers must remove/reassess claims rather than silently omit them.

## Trust boundary and limitations
This module does **not** determine semantic entailment. The upstream verifier must be independently tested, bound to exact evidence versions, and robust against prompt injection in retrieved material. The assessment object must be produced by that trusted component, not accepted directly from an LLM or user. This gate also does not replace citation rendering, spoiler checks, or atomic publication.

No EPUB text, plot facts, or source-derived fixtures are included.
