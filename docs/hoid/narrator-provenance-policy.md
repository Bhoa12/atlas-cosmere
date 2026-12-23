# Narrator provenance policy

Status: proposal; metadata-only; provider-neutral.

## Purpose

Hoid's narration must not be treated as ground truth merely because it is delivered in Hoid's voice. A narrator statement is evidence that the narrator made a statement, not automatically evidence that the described event is objectively true.

## Claim provenance classes

- `directly_observed`: an event explicitly depicted by an admitted source within the reader's authorized frontier.
- `narrator_reported`: a statement attributed to a narrator or storyteller. Preserve attribution.
- `character_belief`: an explicitly attributed belief, inference, or memory of a character.
- `author_confirmed`: an external author statement, separately scoped and never silently merged into in-book canon.
- `reader_inference`: a derived interpretation whose premises must be listed.
- `unverified`: insufficient admissible evidence; do not complete from model knowledge.

## Policy

1. Preserve speaker and narrative-layer attribution on every extracted claim.
2. Never promote `narrator_reported` to `directly_observed` without independent admissible evidence.
3. Treat deliberate deception, unreliable memory, framing, and rhetorical performance as possible claim attributes, not global assumptions about every statement.
4. Author Q&A and public event records remain external sources. They require exact source snapshots, scope review, and explicit admission before use.
5. A cross-work or unknown-scope source is quarantined. Quarantine propagates to derived summaries, embeddings, retrieval records, and claim edges.
6. Apply reader work/edition/unit frontier checks after provenance classification and again inside the publication transaction.
7. If evidence conflicts, retain both attributed claims and report the conflict; do not silently resolve it.
8. The provider receives only server-authorized evidence handles and provenance labels, never unrestricted source records.

## Minimum claim envelope

Each claim must carry: claim ID, work ID, edition ID, manifest revision, unit locator, provenance class, speaker/narrator ID when known, evidence IDs, confidence rationale, and spoiler-policy decision. Unknown fields fail closed.

## Acceptance criteria

- Hoid-attributed statements remain attributed in answer output.
- An author Q&A cannot override a book passage by default.
- A quarantined cross-work record cannot enter retrieval or any derivative index.
- A statement from a later unit is blocked even if its provenance class is valid.
- Conflicting evidence produces an explicit uncertainty result.
- Provider adapters receive identical authorized envelopes regardless of vendor.

## Source-watch linkage

See `source-watch/2026-12-23-narrator-reliability-watch.json`. That record stores bibliographic metadata and a source locator only; it deliberately stores no answer text or narrative revelation.

## Limitations

This policy is not a semantic truth oracle. It requires a trusted ingestion/classification process, immutable source snapshots, authenticated review, edition-bound unit mapping, and transactional publication.
