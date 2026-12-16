# Source provenance lifecycle

This contract separates a bibliography declaration from possession, verification,
structural parsing, evidence indexing, and permission to answer narrative questions.

## Lifecycle

- `declared_not_located`: a user named a work; no bytes have been located.
- `located_unverified`: a candidate file exists, but its identity and integrity are not established.
- `verified_metadata_only`: edition metadata is checked; narrative retrieval remains disabled.
- `structure_verified`: container and reading-unit structure are checked; no narrative evidence is implied.
- `evidence_indexed`: local bytes and manifest hashes are verified and evidence records have provenance.
- `quarantined`: integrity, parsing, rights, or safety checks failed; retrieval is disabled.

The schema deliberately does not infer a lifecycle transition from a filename or
from a bibliography entry. A transition requires a separate ingestion operation
and recorded evidence. Missing fields never mean "verified".

## Required invariants

1. A declaration is not proof that a file is available.
2. A verified container is not proof that every passage was parsed correctly.
3. Structural chapter identifiers are not narrative summaries.
4. Narrative authorization remains disabled until evidence is indexed and each
   claim is separately scoped to the reader's server-authoritative progress.
5. Any hash mismatch, malformed manifest, unknown edition, or unsupported parser
   result moves the source to quarantine or leaves it unverified.
6. Never store full protected book text in this repository. Store only necessary
   metadata, structural locators, hashes, and original evidence-backed summaries.
7. Public publisher samples must carry a bounded coverage declaration; sample
   access cannot authorize claims about unprovided chapters.

## Application to the supplied bibliography

The declared `cosmere.epub` catalogue and Roshar EPUB collection start at
`declared_not_located` / `unavailable` unless their actual bytes are accessible
and independently checked in the execution environment. This record is a
catalogue declaration, not an ingestion report.

The five main Roshar novels remain count-only until their individual title and
edition metadata are read from the supplied source index. Do not invent titles,
chapter counts, or chapter boundaries.

## Security boundary

The JSON Schema is a structural contract, not an authorization engine. The
server must enforce state transitions, calculate SHA-256 itself, and derive
`narrativeAuthorization` from verified ingestion and claim-level spoiler review;
clients must not submit trusted lifecycle or authorization states.
