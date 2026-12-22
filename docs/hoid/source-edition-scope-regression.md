# Source edition scope and CI regression

## Edition binding

An evidence source is bound to one or more exact edition identifiers through the required `edition_ids` field. Authorization requires the reader grant's edition identifier to be present on every node in the source lineage. A mismatch denies retrieval with `edition_scope_mismatch`; edition identity is never inferred from a work title or provider metadata.

## Reading boundary validation

The grant's maximum completed reading unit is validated before lineage evaluation. Every ancestor must remain within that ceiling. This avoids coercive comparisons against malformed grant values.

## Regression diagnosis

The previous hosted run for PR #805 failed two lineage tests because the test helper always requested source ID `s1` while the fixtures registered `summary-1` and `derived`. The production lineage resolver correctly returned `missing_lineage_record`. The helper now accepts the requested source ID, and the tests assert the actual registered leaf.

## CI

The focused workflow targets this stacked branch and runs on Node.js 22. No source text, EPUB bytes, summaries, or embeddings are stored here.
