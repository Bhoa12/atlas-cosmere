# Versioned disclosure frontier

## Purpose

This policy authorizes a proposed claim only against a complete, explicit
cross-work dependency frontier and a reader-progress snapshot. It is
provider-neutral and returns authorization metadata only.

## Required identity

Every request carries a stable `claimId` and a trusted `catalogRevision`.
Every dependency and progress entry carries `workId`, `editionId`, and
`manifestRevision`. Chapter ordinals are meaningful only within that exact
edition and manifest.

The frontier must be non-empty. An empty frontier is not proof that a claim is
spoiler-free; it is missing authorization data and is rejected.

## Fail-closed rules

- Every dependency must be satisfied.
- Missing progress, edition mismatch, manifest mismatch, or insufficient
  chapter progress blocks the disclosure.
- Duplicate work entries and malformed ordinals are rejected.
- The model/provider must never author or downgrade the frontier.
- A trusted, reviewed catalog process must supply the complete frontier.
- Recheck the authoritative progress revision at publication time; this
  function alone does not provide transactional storage or concurrency control.

## Limitations

This is a deterministic structural gate. It cannot discover omitted narrative
dependencies or determine whether prose semantically reveals a later event.
Unknown relationships must cause abstention upstream. It does not authenticate
the catalog revision cryptographically; production deployment must bind
catalogRevision to a signed/versioned catalog artifact and verify that
signature before calling this function.

No EPUB content, excerpts, summaries, or narrative facts are stored here.
Fixtures are synthetic.
