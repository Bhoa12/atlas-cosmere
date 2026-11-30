# Run 430 — timeline integration regression

## Purpose

This maintenance change corrects a stale source-wiring assertion in
`entityProgressTimelineApplicationIntegration.test.ts`. The test previously
expected the screen to pass `bookScope: routeExecution.scope` directly to the
timeline adapter. That responsibility was moved into
`entityProgressTimelineApplicationAdapter.ts`, where the provider-neutral
application service resolves the route and forwards `execution.scope`.

The implementation was already using the safer layered boundary; the failing
assertion described the pre-refactor wiring.

## Contract under test

- `HoidScreen` owns the current UI turn, the live cursor snapshot and the
  cancellation/current-turn guard.
- The screen dispatches through
  `createHoidEntityProgressTimelineApplicationAdapter`.
- The application adapter accepts only a resolved `timeline` route.
- The application adapter forwards the dispatch's progress snapshot and the
  resolved route scope to the existing evidence-bound timeline adapter.
- The timeline adapter remains responsible for approved evidence, source and
  unlock chapter checks, reading-order semantics, citations and progress
  freshness.
- A missing or invalid timeline result remains unavailable; no provider
  fallback or inferred chronology is permitted.

## Validation

The static integration test now checks each responsibility in the file that
owns it. The behavioral adapter suite separately verifies exact arguments,
stale-progress rejection, cancellation, dispatch identity and provider-port
rejection.

No production behavior is changed by this regression fix.

## Source and spoiler boundaries

This change uses only repository source code and synthetic test fixtures. It
does not read, extract, copy or upload EPUB passages. It adds no claims,
chapter locators, editorial approvals, recommendation routes or spoiler
permissions. The empty production editorial registry remains fail-closed.
