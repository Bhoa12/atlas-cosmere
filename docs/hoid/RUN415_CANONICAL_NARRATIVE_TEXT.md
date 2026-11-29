# Hoid IA Run 415 — canonical narrative text across trust boundaries

## Objective

Use one provider-neutral text contract at the boundaries where editorial prose is staged, attested, sent to a selector, or projected to the reader. Run 414 protected provider egress; this run closes the corresponding gaps in editorial claim validation and answer presentation.

## Canonical text rule

`isHoidCanonicalNarrativeText(value, maximum)` accepts text only when it is non-empty, within the caller's existing length budget, already trimmed, already Unicode NFC, and contains no Unicode General Category `Cc` or `Cf` characters by default; reader-facing mode permits only TAB/LF layout separators while continuing to reject C1 and formatting controls.

Provider egress uses the strict default and rejects every Cc/Cf character. Editorial and reader-facing prose may opt into TAB/LF layout separators only; CR remains rejected. U+034F is also rejected because it is an invisible combining grapheme joiner.

The helper never normalizes, strips, or rewrites input. A mismatch is rejected so claim hashes, review attestations and request fingerprints continue to identify exactly the text that was reviewed.

## Boundaries covered

- Legacy and exact-unit approved claim attestations.
- Atomic claim and relationship-draft staging.
- Provider selector egress.
- Trusted answer presentation and both display projection paths.
- The final narrative answer envelope.
- Knowledge summaries used by approved-claim evidence bindings.

## Security semantics

This is a text-integrity and presentation guard, not an editorial approval, source-verification or spoiler authorization mechanism. Exact-unit evidence identity, independent per-work unlock thresholds, transitive spoiler dependencies, progress revalidation and the trusted answer host remain authoritative.

Invalid text causes the complete affected claim or answer to be rejected. No partial answer is rendered and no silent Unicode rewrite occurs.

## Tests

Synthetic tests cover NFC acceptance, decomposed accents, C0/C1 controls, bidi controls, invisible format characters, trimming and length bounds. Integration regressions exercise editorial staging, claim attestation, provider egress, answer presentation, display projection and the final UI envelope.

No EPUB/XHTML body, source passage, chapter text or private locator is added. No narrative facts or reading order are introduced.
