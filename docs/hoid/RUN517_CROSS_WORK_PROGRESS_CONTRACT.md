# Hoid IA — cross-work progress and spoiler contract (Run 517)

## Purpose
Define how a reader's progress is represented and enforced when a question or answer spans multiple Cosmere works. This is a provider-neutral contract; it does not assert that any private EPUB is accessible.

## Progress model
A progress snapshot is scoped to a reader, work ID, edition ID, and manifest revision. Its position is a canonical ordered section boundary, not a raw EPUB offset. The snapshot also carries a monotonic revision and capture time. Missing, ambiguous, stale, or mismatched values are not interpreted as "read everything".

An authorization is separate from progress. It names the exact work/edition/revision and the maximum permitted boundary. Authorization can narrow progress but cannot widen it. Cross-work requests require a separate authorization for every work whose narrative evidence may be used.

## Resolution rules
1. Resolve each requested work to one catalog ID; title-only ambiguity yields abstention.
2. Resolve edition and manifest revision before mapping chapter/section coordinates.
3. Treat each evidence item as belonging to exactly one work and edition.
4. Evaluate each item against both confirmed progress and explicit authorization.
5. For a multi-work answer, permit publication only if every claim's evidence passes for every relevant work.
6. If any claim fails or cannot be evaluated, remove that claim only if the answer remains coherent and safe; otherwise abstain from the whole answer.
7. Revalidate snapshot revisions immediately before publication. A changed revision invalidates the decision and requires reevaluation.

## Fail-closed cases
Abstain on unknown work/edition, unresolved chapter numbering, duplicate or conflicting progress records, stale manifest revisions, missing evidence provenance, or a request that implicitly requires future knowledge. Never infer progress in one series from progress in another.

## Non-narrative metadata
Catalog descriptions and reading-order metadata may be used only when independently classified as non-narrative and allowed by policy. A title's presence in the catalog is not proof of content access or spoiler safety.

## Provider boundary
The model/provider may propose claims and evidence references. It cannot assign canonical coordinates, alter progress, authorize evidence, classify metadata, or publish directly. Those decisions belong to trusted host components.

## Synthetic acceptance cases
- Work A is complete; Work B is unread: evidence from B is denied even if A is complete.
- Authorization for chapter 3 cannot be widened by progress through chapter 8.
- Two editions with different manifests do not share chapter coordinates.
- A progress update between evaluation and publication forces reevaluation.
- An ambiguous work title or chapter label returns abstention.
- One unauthorized claim in a multi-work response prevents unsafe publication.
- A catalog-only record never satisfies a passage-evidence requirement.

## Privacy and copyright
Store only catalog metadata, canonical structure, provenance identifiers, and original supported summaries. Do not commit EPUBs, extracted passages, or long quotations. If a passage cannot be retrieved and verified, do not claim to have consulted it or invent its contents.
