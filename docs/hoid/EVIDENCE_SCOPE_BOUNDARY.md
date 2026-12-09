# Hoid evidence scope boundary

`src/hoid/core/evidenceScope.ts` is the first Hoid module on the current
`main` ancestry. It is intentionally provider-neutral and contains no EPUB
content or narrative-derived fixtures.

## Contract

The caller supplies a reader progress snapshot and an evidence locator. The
function permits only a verified evidence interval wholly at or before the
reader's boundary, with exact work, edition, and boundary-map revision matches.
Invalid, missing, mismatched, or future data is denied.

`allowed: true` means **scope-compatible only**. It is not approval to show the
passage or generated answer. The response pipeline must still independently
verify provenance, assess semantic spoilers, validate claim support, and
revalidate progress immediately before publication.

## Trust boundaries

- `sourceVerified` and `locatorVerified` are attestations; this helper does not
  authenticate their producer or inspect an EPUB.
- Ordinals must come from a verified edition-specific boundary map. Do not
  derive chapter order from display labels.
- Progress must be read from the user's current work-specific state. Never
  transfer progress between books or infer cross-work chronology.
- Keep provider SDKs, prompts, extracted text, and private EPUB bytes outside
  this module and repository.
- Unknown status, unavailable passage, or failed downstream gate means abstain.

## Required integration tests before use

1. Same work/edition/map and interval within progress is scope-compatible.
2. Any work, edition, or map revision mismatch is denied.
3. Unverified source or locator is denied.
4. Reversed, unsafe, negative, or non-integer ordinals are denied.
5. An interval ending after progress is denied.
6. A later progress revision invalidates any previously computed release decision.
7. Scope-compatible evidence still cannot publish without separate spoiler and
   factual-support assessments.

## Not implemented here

EPUB package parsing/authentication, source retrieval, canonical progress
storage, semantic spoiler classification, factual entailment, provider adapters,
and atomic publication are deliberately out of scope. The user's supplied
bibliography remains a catalogue only until the actual private files and their
edition-specific structures are available to a trusted local adapter.
