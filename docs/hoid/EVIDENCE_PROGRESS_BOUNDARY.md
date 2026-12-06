# Evidence-to-progress authorization boundary

This module permits a retrieved evidence locator only when it is bound to the exact
verified source-access result and the reader's resolved work, edition, and manifest
revision. Evidence units must have a non-negative safe-integer ordinal no later than
the reader's confirmed ordinal.

## Contract

- Inputs are outputs of trusted source-access and progress-resolution components.
- Evidence must repeat the exact source ID and verification ID, plus work, edition,
  and manifest revision. Any mismatch denies authorization.
- The result is a sanitized locator envelope; it does not return narrative text.
- Unknown, malformed, unresolved, or future-position evidence is denied.

## Limits

This gate does not establish that the evidence is factually relevant, that its locator
actually resolves, or that cross-work dependencies are safe. The pipeline must still
validate retrieved content, apply explicit cross-work spoiler policy, and validate
citations before generation/publication. Never use model memory as a fallback for
missing evidence.

## Privacy

Tests use synthetic identifiers only. No EPUB text or protected passages are stored.
