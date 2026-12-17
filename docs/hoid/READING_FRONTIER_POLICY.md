# Reading Frontier Policy

This provider-neutral policy decides whether every evidence item is within the reader's authorized frontier.

## Rules

- The reader cursor is bound to a work, edition, manifest revision and unit ordinal.
- Same-work evidence is allowed only for the exact edition and manifest revision and at or before the cursor.
- Evidence from another work is denied unless an explicit grant names that exact work, edition and manifest revision and supplies a maximum unit ordinal.
- An answer is publishable only when it contains at least one evidence item and every item is allowed. Mixed safe/unsafe evidence therefore fails closed.
- The module accepts metadata only. It never accepts or returns literary text, excerpts, summaries, embeddings or provider payloads.

## Trust boundary

Inputs must be plain data records with own data properties and an allowlisted schema. Accessors and unknown keys are rejected without invoking getters. As with all in-process JavaScript validation, this is not a security boundary against hostile Proxies; deserialize untrusted input into bounded JSON in a separate trusted transport layer first.

## Cross-work grants

Publication order is not a safe proxy for spoiler dependencies. Cross-work permission must be computed by a separate, versioned dependency policy and passed here as an explicit, edition-bound grant. Missing, stale or ambiguous grants deny access.

## Non-goals

This module does not authenticate the reader, establish the correctness of a manifest, resolve Cosmere chronology, inspect EPUB bytes or prove that a citation supports a claim. Those remain separate responsibilities.
