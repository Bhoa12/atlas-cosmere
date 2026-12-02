# Run 488 — Recommendation authorization composition boundary

## Purpose

Define the trusted composition point between editorial recommendation approval and the session-local one-shot action registry. The registry is a capability store, not an editorial policy engine.

## Trust zones

1. **Untrusted provider output** — suggestions, explanations, identifiers, and requested locations. Treat all fields as data; never accept provider-supplied authorization, progress, edition locators, or revision values.
2. **Editorial decision service** — resolves claims and evidence against reviewed, spoiler-scoped records. It alone determines whether a recommendation and its target are eligible for the reader's current context.
3. **Trusted reader host** — obtains authoritative completed progress, selected edition, and verified navigation manifest; owns the action registry and invokes the reader API.
4. **HoidScreen** — receives display-safe projection and opaque handles only. It cannot mint handles or supply a locator, chapter, subject, or progress value at execution.

## Required issuance sequence

The host must perform these steps in order, within one trusted orchestration path:

1. Validate provider output against the provider-neutral response schema; discard unknown fields and reject malformed output.
2. Resolve the proposed recommendation to a reviewed editorial record. No matching record means abstain.
3. Evaluate the spoiler policy against authoritative completed progress and the selected work/edition scope. Do not treat the currently opened chapter as completed.
4. Resolve the target through the verified edition manifest. Check that the locator exists, maps to the expected unit ordinal, and is within the allowed progress boundary.
5. Read a coherent authorization snapshot containing subject identity, progress revision, scope fingerprint, editorial revision, and manifest revision.
6. Call the registry's `issue` only after steps 1–5 succeed. Keep the registry and its handle factory private to the host.
7. Project only approved display text and the opaque handle to the UI.

The registry's public `issue` method does not independently establish these conditions. Exposing it to UI code, providers, or general application modules would violate this boundary.

## Required action-time sequence

1. Receive only the opaque handle from the UI.
2. Consume it through `resolveAndConsume`; never reissue or retry a consumed handle.
3. Re-read a coherent authoritative snapshot. Any read error, revision mismatch, or unavailable store is a rejection.
4. Re-resolve the stored edition and locator against the current verified manifest; confirm the target remains spoiler-eligible. Snapshot equality alone is not a substitute for locator validation.
5. Invoke the trusted reader API with the host-resolved locator. Do not pass through UI-supplied navigation data.
6. If any step fails, do not navigate and do not disclose the rejected locator in UI telemetry.

## Coherence and concurrency

Progress, editorial revision, and manifest revision must be read as a coherent snapshot (transaction, versioned read, or retry-on-version-change). If the stores cannot provide coherence, abstain. A change between final validation and reader invocation must be handled by the reader host's own authorization check; do not rely on a UI-side check.

## Provider-neutral contract

Providers may return candidate topic identifiers and plain proposed text only. Provider adapters must map provider-specific payloads into a narrow internal DTO, enforce size limits, and reject unsupported fields. Provider output must never contain a trusted `HoidRecommendationAuthorizationSnapshot`, `HoidAuthorizedReaderAction`, or action handle.

## Required tests before enabling navigation

- Provider-supplied locator, ordinal, subject, or revision is ignored/rejected.
- No editorial record, ambiguous record, or insufficient evidence yields abstention.
- Incomplete/unknown progress and edition mismatch yield abstention.
- Target just beyond completed progress is rejected.
- Manifest changes between projection and action reject the handle.
- Non-coherent snapshot reads reject.
- Reader API rejects a locator that becomes invalid after host validation.
- UI cannot access registry issuance or raw action payloads.
- No rejected locator or protected passage appears in telemetry.
- Every successful navigation is attributable to a reviewed record and verified manifest entry.

## Content and source handling

The supplied EPUB bibliography is a catalog, not proof that any passage is currently accessible. Use only verified metadata, reading structure, and original summaries supported by accessible material. Do not store or upload full protected text. If source access or passage support is missing, abstain rather than infer.

## Exit criteria

Navigation remains disabled until the trusted host composition exists, the adversarial tests above pass, and the final branch's CI is green. This document does not claim that these integrations or tests already exist.
