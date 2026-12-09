# Source readiness assessment

This module is a metadata-only gate. It does not inspect an EPUB, authenticate a file, extract text, or establish that a locator points to meaningful narrative content.

## Contract

- `catalog_only`, `package_unverified`, `package_verified`, and `navigation_verified` are never usable as evidence.
- `content_located` is eligible only when a non-empty edition ID and a resource/fragment locator are present as own data properties.
- Invalid, missing, inherited, or accessor-backed fields fail closed.
- The returned locator is structural metadata, not copied book text.

A trusted EPUB adapter must independently verify package integrity, resource membership, fragment existence, and the locator-to-edition binding before constructing this input. Spoiler authorization and claim support remain separate downstream checks.

## Privacy and copyright

Keep EPUB bytes and narrative text out of this contract and its logs. Store only identifiers, hashes, navigation metadata, and minimal locators. A catalog entry alone must never be represented as a source that was consulted.
