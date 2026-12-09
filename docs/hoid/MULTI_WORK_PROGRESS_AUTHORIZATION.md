# Multi-work evidence authorization

## Contract

`authorizeEvidenceAcrossWorks` accepts a `progressByWork` record keyed by canonical
`workId` and a bounded list of evidence candidates. Each candidate is checked
against the existing edition- and manifest-bound chapter gate using only the
progress record for its own work.

The result contains authorized evidence IDs and reason-coded rejections only;
it never returns source payloads. Missing progress for one work denies that
candidate with `missing_work_progress`. Malformed batch structure or duplicate
IDs reject the whole batch.

## Security boundary

- Per-work progress must already be verified by the host; this function does
  not authenticate manifests or establish chapter order.
- Edition and manifest revision must match exactly through the delegated gate.
- Cross-work chronology, interludes, series-wide reading order, and semantic
  spoiler detection are deliberately not inferred. They require a separate,
  curated ordering policy and default-deny behavior.
- Structural authorization does not prove that a passage supports a claim or
  that it contains no spoiler.
- Inputs are expected to be plain records. Accessor properties and unexpected
  prototypes are rejected by the record readers and delegated gate.

## Validation

Synthetic tests cover separate progress ceilings, missing work progress,
duplicate IDs, and accessor-backed progress maps. Tests are authored but have
not been executed in this environment.
