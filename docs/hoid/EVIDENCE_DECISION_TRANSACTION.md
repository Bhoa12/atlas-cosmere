# Hoid IA — Evidence decision transaction contract

## Status

Design contract only. This document does not claim that a runtime implementation or tests exist.

## Purpose

Prevent a claim from being authorized against mixed versions of reader progress, edition manifests, source retrieval results, or spoiler policy. The decision is a short-lived transaction over one immutable input snapshot.

## Trusted inputs

The host, not the language model, constructs a decision snapshot containing:

- request identifier and monotonic decision generation;
- reader progress for every work required by the claims;
- canonical manifest identifiers and revisions;
- source-access receipts issued by the trusted retrieval adapter;
- evidence records and their claim dependency edges;
- spoiler-policy version;
- an expiry or invalidation token controlled by the host.

Model output may propose claim text and reference opaque evidence IDs. It must not mint or alter progress, locators, source receipts, manifest revisions, policy versions, or decision generations.

## Transaction phases

1. **Capture** — host obtains one immutable snapshot and its generation token.
2. **Resolve** — resolve every evidence locator against the exact manifest revision in that snapshot.
3. **Provenance** — verify source receipt, edition identity, retrieval state, and claim/evidence dependency closure.
4. **Spoiler decision** — compare canonical positions against the captured progress for each relevant work. Missing or incomparable coordinates fail closed.
5. **Generate** — provider receives only the approved evidence bundle and claim constraints; provider identity is behind an adapter.
6. **Verify output** — every factual claim must map to approved evidence IDs; unknown or unsupported claims are withheld or explicitly marked as unverified.
7. **Commit-to-display** — immediately before rendering, host checks that the generation/invalidation token is still current. If progress, manifest, source receipt, or policy changed, discard the response and restart authorization.

No phase may silently refresh only one field. Any refresh creates a new snapshot and reruns the full decision.

## Decision outcomes

Use a closed result union:

- `approved`: snapshot remains current and every displayed factual claim has valid provenance and spoiler clearance.
- `partial`: only individually approved claims are displayed; blocked claims and dependent claims are omitted.
- `retry-required`: snapshot invalidated or expired; no generated text is displayed.
- `blocked`: required evidence, source access, coordinate resolution, or policy check failed.

Diagnostic details must be non-narrative metadata and must not contain EPUB passages.

## Required invariants

- One response is authorized against exactly one snapshot generation.
- Evidence dependencies are evaluated transitively; a dependent claim cannot survive if a required parent evidence item is blocked.
- Cross-work evidence is checked against each work's own progress, never by comparing ordinals across works.
- A retrieved source receipt is bound to source ID, edition ID/revision, locator, and retrieval operation; it is not user- or model-constructible.
- The model cannot override a blocked decision through prose, tool arguments, or a retry.
- A stale decision is never rendered, even if its earlier checks passed.
- Failure and uncertainty are fail-closed for factual claims; safe conversational scaffolding may remain.

## Acceptance tests (synthetic fixtures)

1. Progress advances after generation but before display: return `retry-required`; render no generated claim.
2. Manifest revision changes between capture and display: invalidate the whole decision.
3. Retrieval receipt is for a different edition or locator: block dependent claim.
4. One claim has two evidence dependencies and one is unavailable: omit that claim and its dependents, preserve unrelated approved claims.
5. Two works have independent progress values: authorize each evidence item only against its own work.
6. Provider emits an unknown evidence ID: withhold the unsupported claim.
7. Spoiler policy version changes: invalidate and rerun all checks.
8. Provider timeout or malformed output: no unverified factual fallback.
9. Snapshot contains duplicate claim/evidence identifiers: reject the snapshot.
10. A successful authorization is replayed with a different request/generation token: reject replay.

## Implementation boundary

Implement this as a provider-neutral application service around the existing canonical coordinate and spoiler-gate components. Keep the host snapshot store, source retrieval, model provider, and renderer behind ports. Do not place source text in logs, telemetry, fixtures, or this contract. The private EPUB catalogue is discovery metadata only until a trusted adapter actually retrieves a specific passage.
