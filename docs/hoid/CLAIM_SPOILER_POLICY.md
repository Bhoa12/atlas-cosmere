# Claim-level spoiler policy

This policy is a final deterministic scope check over claim metadata. It is not a
truth detector, semantic spoiler classifier, authentication mechanism, signature
verifier, or document retriever.

## Trust boundary

The caller must supply:
- the authenticated reader ID from server-side authentication;
- grants already cryptographically verified by the progress service;
- evidence records already provenance-checked by the evidence registry;
- claims with chapter intervals and evidence IDs produced by the answer pipeline.

Never accept grants or evidence metadata directly from a client request or an LLM.
The LLM is not trusted to grant itself access.

## Rules

Every claim must have at least one verified evidence record. Claim, grant and
evidence must refer to the same work, edition and manifest. Each claim's end
chapter and every cited evidence interval must be within that work's independent
completed-through chapter. Any invalid claim rejects the entire result; no partial
claim set is returned.

This is deliberately conservative. Chapter numbering must come from a stable,
edition-specific reading manifest. A future enhancement should replace numeric
chapters with ordered manifest positions for front matter, interludes and
nonstandard structures.

## Limits

At most 40 claims per evaluation, 20 evidence IDs per claim, and 12 works are
expected at the orchestration layer. Inputs must be plain records with safe
identifiers and integer chapter bounds.

## Limitations

This component cannot detect a spoiler hidden in paraphrased prose, infer missing
dependencies, or prove that a cited source entails a claim. A separate semantic
and entailment verifier is required before publication. If that verifier is
unavailable, publication must fail closed.
