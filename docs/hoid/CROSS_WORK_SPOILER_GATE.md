# Cross-work spoiler authorization

This gate is deliberately conservative. Same-work evidence is sent to the existing
work/edition/manifest progress gate. Evidence from another work is denied unless a
trusted verifier accepts a versioned policy containing an exact grant for the reader's
work, edition, manifest revision, and the evidence work.

Each grant specifies a maximum evidence ordinal in the evidence work. The policy
authoring process—not this module—must establish that the grant is spoiler-safe.
Do not infer chronology, shared-character permissions, or reading order from titles,
publication dates, series labels, or model knowledge.

## Integration order

1. Resolve and verify reader progress.
2. Verify source access and retrieve locator metadata.
3. Apply this cross-work gate; apply the existing progress gate to same-work evidence.
4. Validate locator resolution, semantic support, and citations.
5. Generate and revalidate freshness before publication.

A grant is not proof of factual relevance. Unknown, stale, malformed, or unverifiable
policy must deny. Tests use synthetic IDs and no narrative content.
