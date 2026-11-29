# Hoid IA Run 416 — canonical narrative guard regression repair

## Objective

Repair the shared text guard introduced in Run 415 without rewriting or weakening any trust boundary. Run 415's CI exposed a defect in the regular-expression literals, so this run is a corrective follow-up rather than a new narrative-data release.

## Root cause

The generated TypeScript source contained doubled backslashes inside regular-expression literals. As a result:

- the layout-whitespace expression matched the literal backslash, t and n characters rather than TAB and LF;
- the Unicode-property expression did not evaluate the intended Cc and Cf Unicode categories, and instead treated parts of the property notation as ordinary characters.

That caused ordinary Spanish prose, claim statements, provider questions and downstream editorial fixtures to be rejected. The failures were cascading validation failures, not evidence that the underlying source claims had changed.

## Correction

The guard now uses the actual regular-expression escapes:

- /[\t\n]/gu to remove only permitted layout separators from the validation scan;
- /[\p{Cc}\p{Cf}\u034F]/u to reject controls, format characters and the invisible combining grapheme joiner.

The input is still never normalized, stripped or rewritten. NFC, trimming and length checks remain mandatory. Provider egress remains strict; reader-facing/editorial mode permits only internal TAB/LF layout separators. Leading/trailing whitespace is still rejected by the trim rule.

## Regression coverage

Tests now verify:

- ordinary Spanish prose containing letters such as p, c, t and n remains valid;
- literal backslash-plus-t text is not mistaken for a tab;
- internal TAB/LF is accepted only in reader-facing mode;
- decomposed Unicode, C0/C1 controls, bidi controls, invisible format characters and U+034F are rejected;
- the previously affected editorial, provider, attestation, answer-presentation, entity-bundle and trusted-host suites pass together.

## Safety and scope

This change fixes text canonicality only. It does not approve any narrative claim, authorize spoilers, change chapter thresholds, add a reading order or promote staging data into production. Exact-unit source attestations, independent per-work unlock rules, transitive spoiler dependencies and progress revalidation remain authoritative.

No EPUB/XHTML body, source passage, chapter text or private locator is added or uploaded.
