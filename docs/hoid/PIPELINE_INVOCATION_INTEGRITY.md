# Hoid pipeline: invocation integrity

## Status

Integration contract for the provider-neutral pipeline. This document does not claim that the current orchestrator enforces these requirements.

## Observed boundary

`runAnswerPipeline(request, dependencies)` passes the caller-owned `request` object to multiple asynchronous ports. The current implementation does not snapshot or freeze it. A caller or adapter that mutates that object while an awaited stage is running could cause later stages to observe a different prompt or scope than the one initially accepted.

The context port returns a progress revision, which is forwarded to publication as `expectedProgressRevision`. This is necessary but does not, by itself, bind the complete invocation identity or make publication atomic.

## Required invariant

One invocation must use one canonical, immutable request snapshot and one captured progress checkpoint from context resolution through publication. Any mismatch, mutation attempt, cancellation, or missing identity must abstain; it must not silently restart under a different scope.

## Acceptance tests (synthetic metadata only)

1. Mutating the caller's original request after invocation does not change the snapshot seen by retrieval, authorization, drafting, validators, or publisher.
2. A request snapshot containing unsupported values, accessors, cycles, sparse arrays, or exotic objects is rejected before retrieval.
3. The same invocation identifier and captured progress revision are passed to every stage that consumes them.
4. A context response bound to a different invocation identifier is rejected before evidence retrieval.
5. Cancellation after any awaited stage prevents all subsequent stages and publication.
6. Publication receives the exact captured revision and invocation identifier; a stale compare-and-publish result is a non-publication.
7. Adapter exceptions and malformed stage outputs remain fail-closed.
8. Tests assert no provider receives mutable caller-owned objects or a broader work scope than the canonical request.

## Integration plan

- Reuse the canonical invocation snapshot contract rather than inventing a second serializer.
- Extend the pipeline ports with explicit invocation identity only after aligning their existing contracts.
- Add the acceptance tests to the focused Hoid test command and run them in CI.
- Keep source availability, spoiler authorization, semantic support, and atomic host publication as separate authorities.

No EPUB content, narrative facts, or copyrighted passages are required for these tests.
