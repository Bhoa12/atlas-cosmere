# Hoid evidence ledger

This policy binds every evidence locator to a work, edition, navigation-manifest revision,
chapter identifier, and zero-based ordinal. The ordinal is meaningful only inside that
exact manifest; chapter labels or model-generated numbers are never used as authority.

## Authorization rules

- The active session must match the manifest's work, edition, and revision exactly.
- The reading cursor must be a safe integer inside the manifest.
- Evidence chapter ID and ordinal must agree with the manifest.
- Evidence from the active work is allowed only at or before `completedThrough`.
- Evidence from another work is denied unless an explicit grant names its work,
  edition, manifest revision, and independent completed-through boundary.
- Unknown, stale, malformed, or ambiguous data fails closed.

## Trust boundaries

This module authorizes structural scope only. It does not establish factual accuracy,
semantic spoiler safety, copyright permission, or whether a source passage was actually
retrieved. Those require separate retrieval provenance, claim validation, and spoiler review.
A successful decision must not be treated as permission to publish: publication still needs
a fresh session check and an atomic revision comparison.

## Private bibliography

The user's declared Cosmere and Roshar titles may populate a local catalog, but titles alone
do not establish that an EPUB is present or inspected. Keep EPUB bytes and extracted
narrative text out of Git. Store only permitted metadata, navigation identifiers, and
original summaries with provenance.
