# Run 506 — Explicit source retrieval outcome boundary

## Finding from the existing answer-safety kernel

The current `HoidEvidenceRetrievalPort.retrieve(query)` returns `unknown`, after which the kernel normalizes evidence records and checks editorial approval. The evidence record has no explicit retrieval outcome. Consequently, source-access state is represented implicitly by whether a record was returned, while the Run 505 contract requires the distinct states `retrieved`, `unavailable`, and `not-checked`.

This document specifies the adapter boundary needed to make that distinction explicit without changing spoiler policy or editorial approval.

## Port contract

The application-facing adapter should return a closed result:

- `retrieved`: a non-empty, bounded set of source records, each bound to source ID, edition ID/revision, canonical locator, manifest revision, and adapter-issued retrieval receipt.
- `unavailable`: retrieval was attempted but the requested source/locator could not be obtained. It carries a stable reason code, not source text or filesystem details.
- `not-checked`: no retrieval attempt was made; this must never be treated as evidence.

The adapter must not return a caller-selected `retrieved` flag. The trusted adapter constructs the result after successful retrieval and validation. Model/provider output is never accepted at this boundary.

## Validation and fail-closed rules

1. Reject unknown status values, extra fields, malformed arrays, duplicate evidence IDs, and missing provenance.
2. Only `retrieved` may proceed to provenance validation and semantic support assessment.
3. `unavailable` and `not-checked` cannot be converted to an empty successful result or a fallback citation.
4. An adapter exception maps to an unavailable outcome; diagnostics use bounded reason codes and opaque IDs only.
5. Every record must match the requested source, edition, edition revision, and canonical manifest locator.
6. Retrieval success does not imply editorial approval, claim support, or spoiler eligibility; those remain independent gates.
7. A multi-source claim is eligible only when every material dependency is retrieved, supported, editorially approved, and unlocked.
8. The result is bound to the same immutable progress/manifest snapshot used for authorization; stale revisions invalidate the decision.

## Integration with existing kernel

The follow-up implementation should replace the untyped retrieval result with this discriminated outcome and preserve the existing order:

`retrieve -> validate provenance -> editorial approval -> unlock check -> generation -> claim support verification -> progress recheck`

No provider SDK, storage path, EPUB parser, or raw source payload belongs in the kernel. Provider-specific details remain inside the adapter. The kernel should receive only compact, validated original summaries/metadata and opaque provenance.

## Synthetic acceptance cases

- Successful retrieval yields `retrieved` and can proceed only after all other gates pass.
- Attempted but missing source yields `unavailable`; no claim is supported by it.
- No attempt yields `not-checked`; no claim is supported by it.
- Model-supplied status or fabricated receipt is rejected.
- Edition, manifest, or locator mismatch is rejected.
- One unavailable dependency blocks only the dependent atomic claim; independent eligible claims may remain.
- Adapter exception fails closed and diagnostics contain no source text.
- A progress/manifest revision change invalidates the authorization.

## Scope and source privacy

This is an integration contract, not an implementation or proof that any private EPUB bytes are available. The supplied Cosmere/Roshar bibliography remains catalog metadata. Tests must use synthetic fixtures only; do not copy EPUB/XHTML text, extracted passages, private paths, or provider payloads.
