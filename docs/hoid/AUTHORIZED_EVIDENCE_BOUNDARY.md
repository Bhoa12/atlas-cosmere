# Authorized evidence boundary

This module is a provider-independent trust boundary between document retrieval
and model generation. It must run after retrieval and before any provider sees
evidence.

## Contract

`authorizeEvidenceBatch(readingContext, evidenceBatch)` accepts a reading
context with a monotonic revision and one progress entry per work. Every
evidence item must identify its work, edition, navigation-manifest revision,
chapter and source reference.

The function fails closed if any item is malformed, duplicated, references an
unknown work, uses a different edition/manifest, or comes from a chapter later
than the reader's completed chapter. It does not silently filter a mixed batch:
rejecting the whole batch prevents partial or ambiguous evidence from reaching
generation.

## Integration rule

Call this function immediately after the retriever returns and before calling
the provider adapter. Pass only the returned `evidence` to generation, and
bind the returned receipt to claim validation. The publisher must still compare
the current authoritative progress revision atomically; this module cannot
prevent progress changing after retrieval.

## Limits

This is an authorization boundary, not a semantic spoiler classifier. It
cannot determine whether a sentence indirectly reveals a future event, whether
a citation truly entails a claim, or whether sourceRef points to a verified EPUB
location. Those require separate validators and a verified source manifest.

No EPUB text or private source data belongs in tests, fixtures, logs or Git.
