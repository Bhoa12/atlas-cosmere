# Source access attestation boundary

A catalog entry is metadata, not proof that its EPUB can currently be read. A trusted source adapter may produce a metadata-only access attestation after performing an actual access check.

The validator binds that result to the catalog entry's exact `sourceId` and `editionId`, requires `checked: true`, and accepts only explicit access and unit-map states. It returns identifiers and statuses only; passage text, paths, URLs, credentials, and arbitrary adapter fields are rejected.

## Important limits

- The validator does not itself inspect an EPUB or authenticate the adapter. The caller must supply an adapter from the trusted composition root.
- `accessStatus: available` is not permission to retrieve any chapter. Retrieval still requires a separate progress/spoiler authorization decision and passage-level provenance.
- `unitMapStatus: verified` must mean the adapter checked the structural map for this edition; it must not be inferred from a title or a user-supplied catalog listing.
- Do not persist or export copyrighted passage text through this contract. It is metadata-only.

Focused test command: `node --test tests/hoid/validateSourceAccessAttestation.test.mjs`.
