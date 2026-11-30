# Hoid IA — Run 443 CI regression repair

## Cause

Run 442 registered one additional inspected chapter document and one additional original summary for **El Camino de los Reyes** (chapter 25). The implementation and source receipts were updated, but three metadata/readiness/ingestion test files retained the previous snapshot counts and next-cursor expectation.

The failed Run 442 workflows were limited to stale expectations in:
- source coverage display projection;
- chapter knowledge readiness;
- source ingestion planning.

The same assertions were exercised by multiple workflow suites (including global coverage, chapter/spoiler integration and the progress-bound editorial queue). The exact-unit spoiler runtime itself was not changed by this repair.

## Reconciled expectations

- Inspected chapter documents: 118 → 119.
- Original summaries in editorial staging: 73 → 74.
- El Camino de los Reyes inspected chapter documents: 24 → 25.
- El Camino de los Reyes staged summaries: 23 → 24.
- Next eligible source-inspection cursor for El Camino de los Reyes: chapter 25 → chapter 26.

The summary for chapter 25 remains pending independent review. Its first eligible reader cursor remains chapter 26. The ingestion plan is metadata-only and still requires explicit local source selection; the next task does not assert that the EPUB is currently accessible.

## Invariants preserved

- No source prose, EPUB bytes, XHTML body, device URI or private path is committed.
- No source fingerprint, edition identity or navigation binding is changed.
- No editorial receipt is created or promoted.
- Production knowledge and approved claims remain unchanged.
- No progress cursor or spoiler authorization is changed.
- Exact-unit authorization remains the production narrative authority.
- Duplicate visible chapter labels remain identity-only; no numeric fallback is introduced.
- `main` and all prior branches remain untouched.

## Validation

The updated branch must pass the affected source-coverage, chapter-readiness, ingestion-plan, spoiler-dependency and editorial-queue workflows before this repair is considered complete.
