# Hoid release decision receipt

## Purpose

This contract is the final, provider-neutral checkpoint between answer generation and publication. It does not generate text, retrieve sources, persist progress, or classify spoilers. It verifies that the upstream stages produced a complete and mutually consistent release record.

## Data minimization

The receipt contains identifiers, chapter ordinals, policy versions, and digests only. Never place EPUB text, quotations, summaries, prompts, or the generated answer in this object. `answerDigest` is an opaque digest supplied by the host.

## Required invariants

- Schema version is explicitly supported.
- Invocation, work, edition, manifest, and answer identities are present.
- The progress revision is unchanged between authorization and final publication.
- Every evidence item belongs to the exact work and edition, has a verified locator, and is explicitly authorized.
- Every claim references known evidence, and no evidence is left unbound.
- The independent spoiler assessment is `clear` and names every evidence and claim reviewed.
- Any missing, stale, uncertain, malformed, or uninspectable field blocks release.

## Integration contract

Call `validateReleaseDecisionReceipt(receipt)` immediately before publication. A successful result is necessary, not sufficient: the host must still atomically verify the progress revision and publish the exact answer whose digest is recorded. Do not treat this receipt as a substitute for transactional storage or a semantic spoiler detector.

## Tests

Run:

```bash
node --test src/hoid/policy/releaseDecisionReceipt.test.cjs
```

The tests use synthetic identifiers and contain no private book material.
