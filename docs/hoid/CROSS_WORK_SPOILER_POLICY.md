# Cross-work spoiler policy

## Purpose
Prevent a response about one Cosmere work from silently drawing on another work
unless the reader's trusted progress and a server-owned dependency rule explicitly
authorize that cross-work evidence.

## Security model
- The catalogue and dependency graph are server-owned inputs, never model output.
- Unknown works, editions, malformed progress and absent dependency records fail closed.
- Progress means chapters explicitly completed, not merely opened or currently being read.
- A dependency edge `fromWorkId -> toWorkId` means evidence from the target work
  may be used while answering about the source work only after the target reaches
  `requiredThrough`.
- Evidence from the active work is limited to `completedThrough`.
- This module authorizes evidence references; it does not establish that the cited
  passage actually supports a claim. A separate evidence-integrity verifier must do so.

## Integration contract
1. Resolve the authenticated reader's progress from trusted persistence.
2. Build the immutable reader snapshot and capture its revision.
3. Build the policy from the versioned server catalogue.
4. Call `authorizeCrossWorkEvidence` for every candidate evidence item.
5. Pass only allowed evidence IDs and source spans to the provider.
6. Re-check the progress revision immediately before publication.
7. If the revision changed, discard the generated answer and restart authorization.

## Conservative catalogue policy
Do not infer reading order from publication order, chronology, fandom wikis or model
knowledge. Add dependency edges only after editorial review and source verification.
If a relationship is unknown, leave it absent: cross-work evidence remains blocked.
A single numeric chapter threshold is a deliberately small first contract; later
versions may use stable passage IDs and edition-specific equivalence maps.

## Copyright and source handling
Store bibliographic metadata, chapter boundaries, source identifiers and original
summaries. Do not commit full copyrighted EPUB text or extracted long passages.
An unavailable private source must remain marked unavailable; never fabricate
chapter mappings, summaries or dependency facts.

## Verification
Run:
```sh
node --test src/hoid/runtime/cross-work-spoiler-policy.test.mjs
```
