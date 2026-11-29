# Run 409 — spoiler-safe recommendation explanations

## Purpose

Provide a deterministic, provider-neutral explanation for why curated reading-path recommendations are available or withheld. The explanation is intended for the reader-facing application layer; it is not an authorization mechanism.

## Changes

- Add `explainHoidCuratedPathRecommendationOutcome`.
- Announce recommendations as available only when the evaluator returns `ready` and the display projection carries the in-process capability emitted by the trusted projector.
- Reject structural lookalikes and serialized projections as proof of availability.
- Explain an unpublished catalogue explicitly without inventing a cross-work reading order.
- Collapse `all-paths-completed`, `prerequisites-incomplete` and `path-step-in-progress` into one user-facing explanation. The reader is not told whether a route exists behind an unread prerequisite.
- Collapse approval, progress and evidence verification failures into one generic verification message.
- Return only fixed display strings and coarse actions. Never return work IDs, route IDs, chapter references, prerequisite details, progress revisions/fingerprints, evidence IDs or reviewer metadata.
- Preserve manual reader selection; no automatic navigation or progress mutation is introduced.

## User-facing states

| Internal evaluation | Display explanation |
| --- | --- |
| `no-curated-paths` | No verified routes are published; Hoid explicitly declines to invent a reading order. |
| `no-eligible-next-work` | No safe route can currently be recommended; all internal sub-reasons share the same message. |
| `blocked` / `invalid` | A generic verification-unavailable explanation. |
| `ready` + branded projection | Recommendations may be reviewed manually. |

A ready evaluation without a branded projection is withheld. A caller-supplied object or JSON-restored projection cannot produce an availability message.

## Security boundary

- The durable per-work progress ledger remains authoritative.
- The curated route evaluator remains authoritative for prerequisites, reviewer quorum, signed rationale evidence and progress eligibility.
- The display projector must revalidate the current plan before emitting its process-local capability.
- The explanation helper does not grant access, alter eligibility, rank recommendations or mutate progress.
- The UI must render only the exact items from the branded display projection and must revalidate progress before presentation.
- The message deliberately hides which prerequisite or route is pending, preventing the explanation itself from becoming a spoiler side channel.
- `promotionAllowed: false` and `productionWritePerformed: false`.

## Tests

The dedicated suite covers:
- A successful synthetic evaluation and real trusted display-projector composition (with a deterministic test verifier).
- Forged structural projections.
- An empty/unpublished catalogue.
- All no-eligible sub-reasons collapsing to identical display output.
- Blocked and invalid outcomes collapsing to generic verification text.
- Accessor-backed hostile input without getter execution.
- Rejection of unexpected projection data.
- Absence of work IDs, route IDs, chapter references and hidden prerequisite reasons from display output.

All route names, keys, signatures and rationales are synthetic test fixtures. They do not represent Cosmere canon or production approvals.

## Bibliography and content boundary

The metadata-only bibliography remains unchanged. This change adds no reading route, narrative claim, chapter segmentation or summary. No EPUB/XHTML body, protected passage or locator is copied or uploaded.

## Provider independence

The helper has no network access, SDK dependency or provider-specific contract. It receives the evaluator and display-projection values from host-owned ports.

## Isolation

- Branch: `feat/hoid-ia-core-run409`
- Base: `feat/hoid-ia-core-run408`
- Draft PR; no auto-merge.
- `main` is not a target and receives no writes.
- Earlier branches and pull requests remain unchanged.
