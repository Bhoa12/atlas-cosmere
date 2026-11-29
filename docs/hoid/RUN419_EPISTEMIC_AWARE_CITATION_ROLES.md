# Hoid IA Run 419 — epistemic-aware citation roles

## Objective

Make the role of each segment's chapter citations explicit in the reader-facing answer. The same source location can support a reviewed assertion, inform an interpretation, provide context for a theory, or contextualize a recommendation. The UI must not imply that every citation proves the segment's conclusion.

## Contract

- `labelHoidSegmentCitationHeading` maps only the canonical epistemic kind to fixed local copy.
- Unknown, missing, or malformed kinds fail closed to an unclassified heading.
- The function accepts no claim text, citation payload, source handle, provider output, or user-controlled label.
- Cross-work and single-work segments use the same epistemic role label; the actual per-segment chapter locations remain unchanged.
- The projection is presentation-only and does not authorize claims or citations.

## Reader-facing wording

- Evidence-backed assertion: **EVIDENCIAS DE ESTA AFIRMACIÓN**.
- Editorial interpretation: **FUENTES DE ESTA INTERPRETACIÓN**.
- Editorial theory: **INDICIOS Y CONTEXTO · NO CONFIRMAN LA TEORÍA**.
- Reader recommendation: **FUENTES DE CONTEXTO PARA LA RECOMENDACIÓN**.
- Unclassified: **FUENTES CITADAS · CLASIFICACIÓN PENDIENTE**.

The theory heading deliberately avoids calling its citations proof. The guide above the answer continues to explain that contextual evidence does not establish a theory's conclusion.

## Security and spoiler boundaries

- No new narrative claim, source metadata, or EPUB content is added.
- The heading is selected locally from the epistemic kind already projected by the canonical answer envelope.
- Missing or unknown classification never defaults to a factual/evidence-backed label.
- Existing progress-bound answer filtering, chapter identity validation, and exact-unit spoiler dependencies are unchanged.
- No unlock threshold, locator, evidence ID, or private source handle is exposed.

## Validation

Synthetic tests cover all five kinds and malformed/unknown values. The workflow runs the epistemic guide and envelope regressions, plus strict TypeScript for the presentation helper and HoidScreen and a whitespace diff check.

No private EPUB passages, XHTML, summaries, or locators are copied or uploaded.
