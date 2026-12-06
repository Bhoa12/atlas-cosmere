# Hoid source-access gate

## Purpose
The private-source catalog is bibliographic metadata, not proof that an EPUB or passage is present in the runtime. This gate prevents catalog membership from being treated as retrieval permission.

## Contract
`resolveSourceAccess` accepts a catalog work, an availability record, and an injected verifier. It allows access only when the verifier authenticates the record and the record explicitly identifies an available source for the same work, edition, and manifest revision. It returns identifiers only; it does not open files or expose text.

## Trust boundary
The injected verifier must validate record provenance and integrity against the application's trusted source registry. A boolean supplied by an untrusted caller is not sufficient. This module does not implement cryptographic verification, inspect EPUBs, or prove that a particular passage exists. Downstream retrieval must still resolve passage locators and evidence, then apply progress and spoiler authorization.

## Failure behavior
Missing, metadata-only, mismatched, unverified, or malformed records are denied. Exceptions become a typed denial. Callers must not fall back to model memory or fabricate source contents.

## Privacy and copyright
Store source identifiers, edition/manifest metadata, and verification references only. Do not store EPUB full text or upload protected passages. Summaries must be original and evidence-backed; inaccessible passages remain unavailable.
