# Hoid IA Run 492 — Claim-level spoiler policy

## Purpose

Define the deterministic boundary between retrieved editorial evidence and user-visible claims. This is a contract, not an assertion that private EPUB passages are available.

## Claim envelope

Every narrative claim considered for display MUST carry:
- a stable claim ID and an explicit claim type (fact, inference, recommendation, or uncertainty);
- source edition ID and a verified locator range;
- the maximum reading position required to understand the claim;
- an evidence status from the source-availability state machine;
- an editorial review revision and spoiler-policy revision.

The envelope contains metadata and original editorial wording only. It MUST NOT store or transmit full copyrighted passages.

## Authorization rule

A claim is eligible only when all of the following hold:
1. Its source passage was actually retrieved and integrity-checked for the stated edition and locator.
2. The reader's authoritative completed position is known for that same edition.
3. The claim's required position is at or before the completed position.
4. The claim and all dependencies have current editorial and spoiler-policy revisions.
5. Every dependency is independently eligible.

Unknown, inconsistent, stale, or unavailable inputs mean deny. A model/provider score or assertion cannot override this decision.

## Dependency closure

For a synthesis or explanation composed of multiple claims, authorize the complete dependency graph before rendering. If any dependency fails, omit the dependent claim; do not silently paraphrase it into a weaker-looking assertion. A safe partial answer may be returned only when its remaining claims are independently authorized.

## Output boundary

Run the same policy over titles, summaries, examples, recommendation rationales, follow-up prompts, and citations. Do not expose hidden claim text, locators, or spoiler-bearing metadata in denial messages or telemetry.

## Revalidation

Recheck progress, edition identity, source integrity, editorial revision, and policy revision at render time. Any change invalidates the prior authorization. Navigation requires a separate host-owned action authorization and manifest resolution.

## Required synthetic tests

- claim exactly at completed position: allow;
- claim one position beyond progress: deny;
- unknown progress or mismatched edition: deny;
- missing/unretrievable source: deny;
- stale editorial or policy revision: deny;
- dependency graph with one blocked node: dependent synthesis denied;
- spoiler hidden in title or recommendation rationale: deny that output;
- provider attempts to mark evidence verified: ignored/rejected;
- partial response contains only independently authorized claims;
- revalidation after progress or manifest change: deny until reauthorized.

## Non-goals

This contract does not implement EPUB parsing, retrieval, editorial review, progress storage, or a production spoiler classifier. It does not certify any Cosmere claim.