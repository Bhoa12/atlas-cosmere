# Hoid integration consolidation plan

Status: proposal only; no runtime behavior is changed by this document.

## Why this plan exists

Hoid has accumulated a large set of narrowly scoped, mostly draft pull requests. Several proposals are intentionally stacked and are not independently mergeable into `main`. Continuing to add isolated contracts increases review and integration cost without proving that a reader can complete one safe question-and-answer journey.

This plan establishes a merge strategy and a single end-to-end acceptance path. It does not retarget, rewrite, close, merge, or otherwise modify any existing branch or pull request.

## Non-negotiable invariants

1. **Reader frontier is server-authoritative.** Resolve identity from a verified session; load progress by exact work, edition, manifest revision and chapter/unit ordinal.
2. **Fail closed.** Missing, ambiguous, stale, malformed, unverified or unknown-risk data yields abstention, never a permissive fallback.
3. **Evidence authorization precedes content access.** Retrieval may return opaque handles only. A payload resolver must re-check the server receipt and exact authorized scope before dereferencing.
4. **Provider is untrusted.** Provider adapters accept only bounded JSON text and produce inert data. Provider output cannot supply identity, progress, profiles, evidence receipts, spoiler consent, or publication decisions.
5. **Every claim is bound.** Draft claim IDs and evidence IDs must match server-created claim receipts exactly; every claim and the top-level summary cite authorized evidence.
6. **Structure is not truth.** Structural validation, evidence authorization, semantic entailment, spoiler policy, and publication are independent mandatory gates.
7. **No stale publication.** Re-read progress/profile revisions immediately before publication and use transactional compare-and-publish; otherwise abstain.
8. **Privacy and copyright.** Store metadata, reading structure, hashes, opaque handles and original supported summaries only. Never commit full EPUB text, substantial excerpts, embeddings derived from unavailable source bytes, or provider prompts containing unauthorized text.

## Target request lifecycle

```text
HTTP / conversation request
  -> strict request envelope (question + opaque session handle)
  -> authenticate session (server port)
  -> load exact reader progress + approved profile (server ports)
  -> retrieve candidate evidence metadata/opaque handles
  -> authorize complete evidence bundle against edition + manifest + chapter frontier
  -> resolve only authorized opaque handles
  -> provider adapter: bounded JSON text in / bounded JSON text out
  -> parse inert JSON (size/depth limits; duplicate-key policy explicit)
  -> bind draft claims to server-created claim receipts
  -> validate explanation envelope (facts / inferences / hypotheses)
  -> semantic entailment validation against authorized evidence
  -> final spoiler/dependency policy check
  -> re-read progress/profile revisions
  -> atomic compare-and-publish OR abstain
```

The provider must never receive the complete EPUB, unrestricted retrieval results, future chapter payloads, or server secrets. Provider selection is configuration at composition time; domain policy must not import provider SDKs.

## Contracts and ownership

| Boundary | Trusted owner | Required output | Failure behavior |
|---|---|---|---|
| Session authentication | server composition | authenticated principal | deny |
| Progress/profile | server storage + approved registry | immutable revisioned snapshot | abstain |
| Retrieval | catalog/index adapter | candidate metadata + opaque handles | abstain |
| Evidence authorization | canonical spoiler gate | server receipts scoped to work/edition/manifest/frontier | deny entire bundle |
| Payload resolution | server resolver | payload for receipt-bound handle only | deny |
| Provider | replaceable adapter | bounded JSON text | abstain |
| Explanation structure | local validator | frozen typed projection | reject |
| Claim binding | server receipt registry | exact one-to-one binding | reject |
| Semantic validation | independent verifier port | entailment verdict with evidence IDs | abstain |
| Publication | transactional storage port | receipt for same progress revision | compare-and-publish or abstain |

## Pull-request consolidation policy

- Do not create another narrow PR for a concern already represented by an open proposal.
- Treat the current PR stack as proposals, not production capabilities. An open PR, passing isolated workflow, or documentation claim does not mean the feature is present on `main`.
- Before merging any stack, build a dependency map from actual base/head SHAs and inspect every changed file. Do not infer mergeability from PR numbers or old status reports.
- Prefer one coherent integration PR based on the current `main` after prerequisite modules are either merged or deliberately ported with tests. Keep the existing proposal branches untouched.
- If a stack cannot be safely collapsed, select a minimal vertical slice and explicitly document omitted gates; never describe it as production-safe.
- Require review of security-sensitive changes and CI on the exact final head SHA.

## Recommended merge sequence

1. **Catalog and source integrity:** declared inventory, ingestion manifest, edition identity, source hash and lifecycle state. A declared title is not an available source.
2. **Progress and canonical spoiler gate:** exact unit mapping and prerequisite closure; unknown mappings block access.
3. **Evidence authorization and payload resolution:** whole-bundle authorization plus opaque-handle dereference checks.
4. **Authenticated answer orchestration:** server-owned ports and adapter-output snapshots.
5. **Provider boundary and explanation contract:** bounded JSON, claim/evidence binding, fact/inference/hypothesis projection.
6. **Semantic verification and atomic publication:** independently verify entailment and compare the latest progress revision before publishing.
7. **Recommendation service:** only after the same authenticated progress/profile and spoiler policy are used end-to-end.

The sequence is a dependency order, not a statement that these capabilities are already merged or deployed.

## End-to-end acceptance scenarios

Use synthetic works and evidence only.

- Reader at unit 12 asks a question; evidence from unit 13 is never resolved or sent to the provider.
- A cross-work answer is denied in full if any evidence item is outside the reader's frontier or has unknown risk.
- A provider invents an evidence ID, claim ID, profile, progress value or consent flag; the request is rejected.
- A structurally valid but semantically unsupported claim is rejected.
- The provider returns malformed, oversized, deeply nested, duplicate-key or non-JSON output; behavior is bounded and fail-closed.
- Progress advances while generation is running; publication is rejected by revision compare-and-publish.
- An EPUB is listed in the declared catalog but is absent/unverified; Hoid states that the passage is unavailable and does not fabricate a citation.
- A valid answer contains exact source/work/edition/manifest/unit references and original wording, not copied protected passages.

## Private Cosmere source inventory

The declared catalog contains 24 work entries: 17 general Cosmere entries and 7 Roshar entries. The general inventory includes El Imperio Final, El Pozo de la Ascensión, El Héroe de las Eras, Aleación de ley, Sombras de identidad, Brazales de Duelo, El metal perdido, El aliento de los dioses, Elantris, Arena blanca vol. 1–3, Trenza del mar Esmeralda, Yumi y el pintor de pesadillas, El Hombre Iluminado, Islas de la ascuaoscura and Arcanum ilimitado. The Roshar inventory is five principal novels plus Danzante del Filo and Esquirla del amanecer; exact work/edition mapping must be read from the actual EPUB manifests before assigning IDs or chapter ordinals.

This is a declared inventory, not proof that the EPUB bytes are currently mounted, ingested, verified or queryable. No narrative claims may be generated from an inaccessible passage.

## Release gate

A release candidate is acceptable only when:

- all required modules are present on the same tested commit;
- CI passes on that exact commit;
- end-to-end adversarial scenarios above pass;
- provider adapters are replaceable without changing policy code;
- no unverified private source can be queried;
- no response can publish on a stale progress revision;
- documentation distinguishes implemented, tested, and deployment-dependent behavior.

Until then, Hoid remains an experimental architecture and must not claim production-grade spoiler safety.
