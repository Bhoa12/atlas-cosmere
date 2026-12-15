# Hoid mobile fail-closed entrypoint

## Security invariant

The mobile client is not an authority for reading progress, evidence provenance, spoiler scope, or publication. Until an authenticated server gateway exists, the chat screen accepts questions but returns a stable unavailable notice. It does not call an AI provider, inspect local reading flags, or synthesize narrative answers.

## Why this is intentionally limited

The previous screen sent a user-supplied provider key directly from the device and treated client-owned book flags as spoiler authorization. A local fallback also emitted Cosmere lore without source evidence. All three paths are removed from the screen.

## Gateway requirements before re-enabling answers

A future gateway must authenticate the user, load progress server-side, pin an immutable work/edition/manifest snapshot, retrieve chapter-bounded evidence, invoke provider-neutral generation, validate each claim and semantic spoiler risk, re-read progress, and publish transactionally. The client must only render a server-issued published response.

## Source catalog

The private EPUB catalog supplied by the user remains metadata-only until the actual EPUB bytes are available to the ingestion environment. No narrative text or derived summaries are included by this change.
