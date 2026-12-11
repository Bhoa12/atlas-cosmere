# Receipt-bound claim authorization

This gate connects the chapter-scoped retrieval authorization receipt to the
model's structured answer claims.

## Contract

`validateClaimsAgainstReceipt({ response, receiptResult })` accepts only a
successful receipt and a structured response containing a non-empty answer
and one or more claims. Every claim must cite at least one unique evidence ID
present in that exact receipt. Unknown response fields (including tool
directives), duplicate claim IDs, duplicate citations, empty citations and
out-of-receipt evidence cause abstention.

Inputs are required to be bounded plain-JSON snapshots produced by the
upstream trust boundary. This module is not a replacement for hostile-object
snapshotting.

## Security limits

This is a deterministic citation-membership check. It does **not** prove that
evidence entails a claim, detect paraphrased or indirect spoilers, discover
cross-work dependencies, authenticate source files or authorize publication.
Those remain separate mandatory gates. Publication must atomically recheck
the authoritative reader-progress revision.

Only synthetic identifiers are used. No EPUB bytes, excerpts or summaries
belong in this module or its fixtures.
