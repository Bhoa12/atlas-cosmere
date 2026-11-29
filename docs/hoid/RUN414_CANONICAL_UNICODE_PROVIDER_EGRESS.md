# Hoid Run 414 — canonical Unicode at provider egress

## Objective

Harden the claim-selector boundary against visually deceptive or non-canonical Unicode in user questions and editorial candidate text.

## Runtime rule

Before a selection snapshot can reach a provider transport, both the question and every candidate text must:

- already be normalized to Unicode NFC;
- be non-empty, within the existing hard length limit, and trimmed;
- contain no Unicode control characters (General Category `Cc`) or format characters (General Category `Cf`), including bidirectional formatting controls.

The adapter rejects non-canonical input. It does not silently rewrite text after the canonical request factory has computed the request fingerprint. This preserves the invariant that the fingerprint identifies the exact reviewed candidate and question strings.

## Failure behavior

- Non-NFC question: rejected with the existing payload-free `request-fields` issue.
- Non-NFC candidate or candidate containing Cc/Cf: rejected with `candidate-values`.
- Validation occurs before transport dispatch; rejected requests never invoke the transport.
- No raw text, candidate contents, or Unicode code points are added to diagnostics.

## Tests

Synthetic tests cover decomposed accents, a bidirectional override, and a C1 control character. Each case is rejected by snapshot inspection and by the adapter, with an assertion that the transport was not called.

## Security boundary

This check is an egress canonicality guard, not a spoiler filter and not an editorial approval mechanism. The runtime must still build candidates from approved claims, revalidate the selected IDs against exact-unit evidence and live progress, and apply the existing output normalization and spoiler-dependency gates.

The provider receives only the closed selector snapshot and the invocation AbortSignal. No EPUB/XHTML bytes, passages, chapter locators, raw progress, or private file handles are added.

## Validation

The dedicated workflow runs the provider adapter, selection protocol, and timeout tests, then performs a focused strict TypeScript check and diff whitespace check.

No private EPUB text or narrative summaries are included in this change.
