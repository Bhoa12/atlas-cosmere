# Hoid PR backlog triage — 2026-12-14

## Verified repository baseline

- Repository: `Bhoa12/atlas-cosmere`
- Default branch: `main`
- Observed main SHA: `0bc019f1f98906f24aac7ebc3a9f658e42022f94`
- Main is unprotected according to the branch endpoint. Treat this as a risk: do not push feature work to it.
- The root package currently defines only Expo start/android/ios scripts and has no root test, backend, migration, or deployment command.
- At least 100 open pull requests were returned by the first-page listing (the endpoint was queried with per_page=100). The returned set contains extensive duplication and dependency chains.

## Findings

The open proposal set is not an integration-ready release train. It contains multiple competing implementations of the same capabilities:

- provider input/output snapshots and trust boundaries (#661, #636, #623, #591, #588, #563, #582);
- progress contracts, signed progress, PostgreSQL adapters, and CAS publication (#632, #630, #618, #617, #616, #615, #614, #613, #612, #610, #575–#571);
- claim/evidence provenance and retrieval authorization (#650, #647, #643, #642, #641, #640, #638, #631, #630, #628, #627, #626, #625, #624, #622, #621, #620, #619, #608, #607, #604, #603, #602, #600, #599, #597, #596, #594, #593, #592);
- EPUB ingestion and catalog proposals (#658, #657, #656, #655, #659);
- overlapping consolidation/architecture documents (#660, #644, #637, #634, #633, #611, #598, #595, #589, #586, #577, #569, #561).

These numbers identify proposals to inspect, not approvals or proof that their implementations work. A PR's existence, green-looking description, or draft status is not evidence of correctness.

## Recommended canonicalization sequence

Do not merge the entire backlog. Select one implementation per bounded responsibility, then rebase/re-target dependants only after its contract and tests are reviewed.

1. **Repository/test baseline** — establish one dependency-free root test command and a CI workflow that runs it. Do not silently add backend dependencies to the Expo app.
2. **Canonical progress model** — choose one authoritative reader/work/edition/unit/revision contract. Compare #632, #615, #612, #610 and the existing CAS chain (#616–#618, #571–#575). Resolve skipped units, non-linear units, edition migration, and monotonic revision semantics.
3. **Canonical evidence receipt** — choose one receipt schema binding authenticated reader, work, edition, progress revision, authorized unit frontier, and exact evidence IDs/digests. Consolidate overlapping retrieval/provenance proposals rather than composing every branch.
4. **Provider port and isolation** — retain one provider-neutral interface and one immutable input snapshot boundary. Provider output is always untrusted; do not claim that freezing objects is process sandboxing.
5. **Claim-level safety** — validate every factual claim against exact evidence and a semantic spoiler assessment scoped to the same progress revision. Missing/ambiguous evidence means abstention.
6. **Atomic release** — perform progress compare-and-swap and response release in one database transaction. A process-local CAS adapter is test-only, not production persistence.
7. **EPUB ingestion** — integrate ZIP, OPF, navigation, and unit classification as one pipeline with adversarial fixtures. Do not ingest or publish private EPUB bytes in Git.
8. **Mobile integration** — only after the server contract and authenticated gateway are stable; remove client-side provider credentials and direct model calls.

## Mandatory acceptance gates

- One canonical contract per domain; deprecated alternatives explicitly marked.
- Tests run from a documented command in a clean checkout.
- Integration tests exercise the composed flow, not only isolated helper functions.
- Spoiler policy is fail-closed and bound to reader + work + edition + exact progress revision.
- Every answer claim has provenance; unsupported claims are omitted or cause abstention.
- Provider timeout, malformed output, mutation attempt, and outage cannot bypass authorization.
- Progress changes during generation invalidate the pending answer.
- EPUB parser rejects traversal, external entities, malformed archives, duplicate IDs, and unresolved navigation targets.
- No private book text, long excerpts, or generated chapter substitutes are committed.
- CI status and reviewed diff are checked before any merge. No automatic merging.

## Bibliographic boundary

The declared catalog includes the 17 works listed for `cosmere.epub`, plus five main Roshar novels, `Danzante del Filo`, and `Esquirla del amanecer`. This is a catalog declaration only. Unless the source bytes are actually available and parsed in a controlled environment, do not claim chapter ingestion, passage access, or narrative verification.

## Immediate next action

Run a focused review of the proposed canonical progress and evidence receipt contracts, then choose a single vertical slice to rebase on `main`. Keep all experiments in isolated branches. Close or mark superseded proposals only after their useful changes have been accounted for; do not alter unrelated branches as part of this triage.
