# Atomic publication boundary

The answer pipeline uses a single host-owned `compareAndPublish` port instead of a separate context read and publish call.

## Contract

The port receives the validated answer and the expected `requestId` and `progressRevision`. It must, in one atomic host operation:

1. Compare both values against the currently active request and confirmed reader progress.
2. Publish only if both still match.
3. Return `{ status: "published" }`, `{ status: "stale" }`, or `{ status: "rejected" }`.

A stale result abstains as `stale-answer`; any other non-success result abstains as `publication-rejected`. The port must be synchronous; thenables are rejected. The host implementation must not emulate this contract with a read followed by a write, because that leaves a time-of-check/time-of-use race.

This module only enforces the port shape and result handling. It does not prove that a UI/database adapter provides true atomicity; that requires host-specific integration tests.

## Safety and scope

Fixtures use synthetic identifiers only. No private EPUB content, narrative facts, or copyrighted passages are included. Source availability, chapter authorization, cross-work spoiler policy, and claim validation remain separate required gates.
