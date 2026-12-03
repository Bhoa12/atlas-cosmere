# Hoid IA Run 507 — retrieval adapter conformance

## Purpose

Define provider-neutral conformance tests for implementations of the source-retrieval port. This document supplements the retrieval outcome contract; it does not grant evidence authority.

## Boundary

The adapter may report retrieval facts and opaque source locators. It must not:
- approve editorial claims or decide spoiler eligibility;
- synthesize a passage when a source is absent;
- convert timeout, cancellation, parse failure, or partial retrieval into `retrieved`;
- persist or log passage text, EPUB bytes, private paths, or provider prompts.

The host remains responsible for validating the returned discriminated outcome, binding it to a catalog entry and canonical reading coordinates, and applying editorial and spoiler gates.

## Conformance cases

Each adapter implementation must run these cases with synthetic fixtures:

1. **Exact hit:** return `retrieved` only when the requested source and coordinate resolve; include a stable opaque locator and edition/manifest identity.
2. **Absent source:** return `unavailable`; do not substitute model knowledge or a neighboring chapter.
3. **Not attempted:** preserve `not-checked`; do not describe it as a failed retrieval.
4. **Partial read:** if the requested span is incomplete or its boundaries are uncertain, return `unavailable`.
5. **Timeout / cancellation:** return a non-retrieved outcome; cancellation must not be swallowed into a successful result.
6. **Cross-edition mismatch:** reject a locator whose edition or manifest differs from the request.
7. **Malformed provider payload:** reject unknown outcome tags, missing provenance, invalid coordinates, and extra fields at the trust boundary.
8. **Retry:** retries may repeat the same request, but must not broaden its book/chapter scope or alter the requested edition.
9. **Observability:** captured logs, errors, and metrics contain only bounded status codes and opaque correlation IDs—never passage text, source bytes, user progress, or private filesystem paths.
10. **Determinism:** for the same catalog snapshot and request, normalization produces the same canonical outcome; provider-specific ranking is not exposed as authority.

## Required invariants

- Only a validated `retrieved` result can enter evidence verification.
- Retrieval success is not semantic support, editorial approval, or spoiler authorization.
- Any unknown, stale, ambiguous, or failed state is fail-closed.
- Multi-work requests retain separate provenance and are checked against each work's own progress.
- Test fixtures are synthetic and contain no plot facts or protected prose.

## Exit criteria

A concrete adapter is conformant only when these tests run in CI against its implementation and the host-side validator. Documentation or mocked ports alone do not establish conformance. Record the exact adapter version and test report; do not claim production source access until a real authorized source store is configured and independently verified.
