# Answer release gate

## Purpose

Compose the existing metadata scope, claim/evidence-link, and claim-support gates into one fail-closed decision point. The caller should publish only when `authorizeAnswerRelease(...).allowed` is true.

## Order

1. Require non-empty, dense evidence and claim collections.
2. Check every evidence item against the supplied reader progress using the exact work, edition, and verified boundary-map identifiers.
3. Validate that each claim links only to known evidence IDs.
4. Require a complete assessment set bound to those exact evidence IDs; only `supported` passes.

The function returns a decision and stable reason code, not source text or answer content.

## Trust boundaries and limitations

- The progress snapshot and boundary map must be authenticated by the host; this module does not authenticate them.
- Source IDs and locators are identifiers, not proof that source content was actually retrieved.
- The assessment producer is trusted input. This gate checks assessment coverage and bindings, not semantic entailment.
- Ordinal scope is not semantic spoiler detection. A passage may contain a spoiler despite a misleading or overly broad locator.
- No cross-work spoiler policy, rights check, source availability check, or publication-time atomic progress revalidation is implemented here.
- The caller must combine this gate with those controls and atomically revalidate the progress revision at publication.
- This module uses synthetic fixtures only; it does not read or embed private EPUB content.

## Test

`node --test src/hoid/core/answerReleaseGate.test.mjs`

Tests are authored; execution status must be reported separately.
