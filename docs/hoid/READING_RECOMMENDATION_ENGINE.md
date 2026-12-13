# Reading Recommendation Engine

## Purpose
Provide deterministic, provider-neutral reading recommendations from a reviewed prerequisite graph and authenticated reader state. The engine does not infer Cosmere reading order from titles, popularity, fandom claims, or model output.

## Trusted ports
- \`readReaderState(authenticatedReaderId)\`: server-side state, bound to the authenticated principal.
- \`verifyCatalog()\`: returns a catalog whose revision and prerequisite graph have been independently verified.

Both ports are trusted boundaries. Client-supplied progress and model-generated prerequisites are not accepted.

## Catalog contract
A verified catalog contains:
- a non-empty immutable revision;
- unique work IDs and display titles;
- explicitly recommendable entries;
- reviewed prerequisite edges (\`workId\` requires \`requiresWorkId\`).

The graph must be a DAG. Unknown nodes, duplicate edges, self-edges and cycles cause abstention. An empty prerequisite list means only that no prerequisite has been recorded; it is not proof of a canonical reading order.

## Eligibility
A work is eligible only when:
1. it is present and explicitly marked recommendable in the verified catalog;
2. it is neither completed nor in progress;
3. every reviewed prerequisite is completed.

Preference tags affect ranking only. They never override eligibility or prerequisite constraints.

## Fail-closed behavior
Missing identity, mismatched reader state, unverified catalog, malformed/ambiguous state, invalid graph, excessive inputs, or dependency errors return an abstention result and no recommendations.

The service returns IDs, catalog revision, safe reason codes and preference matches. It does not retrieve narrative text or generate plot explanations.

## Privacy and copyright
The catalog may store bibliographic metadata, reviewed prerequisite relationships and preference tags. Do not ingest or publish EPUB text here. Chapter-level progress belongs to the separate progress/evidence authorization service; this engine consumes only trusted completed-work state.

## Limitations
This module is a recommendation eligibility/ranking primitive, not a complete recommendation product. The actual Cosmere/Roshar prerequisite graph must be curated and verified against accessible sources before recommendations can be populated. With no verified graph, the service must abstain rather than invent reading order.
