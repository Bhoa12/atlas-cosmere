# Hoid IA Run 417 — claim-bound epistemic theory classification

## Objective

Distinguish evidence-backed editorial assertions, editorial interpretations and explicitly unconfirmed theories at the level of each answer segment. Preserve provider neutrality and the existing exact-unit spoiler authority.

## Classification contract

- `identity`, `appearance`, `ability`, `limitation`, `relationship`, `event` and `location` remain `evidence-backed-assertion`, labelled **AFIRMACIÓN EDITORIAL CON EVIDENCIAS**. This wording does not claim absolute certainty; it states that the atomic assertion passed the editorial and source-evidence pipeline.
- `interpretation` maps to `editorial-interpretation`.
- `theory` maps to `editorial-theory`, labelled **TEORÍA EDITORIAL · NO CONFIRMADA**.
- A theory classification takes precedence over recommendation intent. A recommendation intent must never upgrade a theory to an evidence-backed assertion.
- `recommend` without a theory or interpretation assertion kind remains `reader-recommendation`.
- Legacy claims without assertion metadata remain `unclassified`; they are never silently treated as facts.

## Trust and integrity

The new `theory` assertion kind is accepted only by the atomic editorial draft validator and exact-unit approved-claim validator. It is included in the existing claim-core digest, so changing `theory` to another assertion kind after review causes an integrity mismatch.

The exact-unit runtime carries the signed assertion kind into its answer segment. The display projection derives the epistemic kind and Spanish label locally. Provider selection still returns only approved claim IDs; providers cannot choose the assertion kind or the UI label.

The classification is descriptive, not an authorization. Every theory still requires exact-unit evidence, reviewer approval/signature, per-work unlock checks, transitive spoiler-dependency checks and live progress revalidation. A citation for a theory supports its source context; it does not prove that the theory is true.

## Presentation

The existing per-segment UI renders the derived label beside the corresponding text and chapter citations. The envelope counts `editorial-theory` separately. Internal claim IDs, evidence IDs, EPUB locators, unlock thresholds and source text remain outside the visible projection.

## Tests

Synthetic tests cover:
- draft acceptance and pending-review state for `theory`;
- claim-hash binding and tamper rejection;
- exact-unit runtime propagation;
- local projection to the unconfirmed-theory label;
- envelope counts and label consistency;
- precedence over recommendation intent;
- continued unclassified handling for legacy claims.

No narrative facts, canon theories, reading order, EPUB/XHTML body, source passage or private locator is added. No private EPUB content is copied or uploaded.
