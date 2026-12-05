# Hoid source-access boundary

## Purpose

Define the boundary between the bibliographic catalogue, source availability, extracted evidence, and spoiler authorization. A catalogue entry is not proof that its EPUB is mounted or that a passage was read.

## Source states

Use explicit states; never collapse them into a boolean `available`:

- `catalogued`: title and bibliographic identity are known.
- `located`: a source asset was found in the configured environment.
- `parsed`: its structure was read successfully.
- `evidence_ready`: a specific passage has a stable locator and provenance record.
- `unavailable` / `parse_failed`: retrieval cannot support claims.

Only `evidence_ready` may enter retrieval. All unknown states fail closed.

## Provider-neutral contracts

A source adapter returns metadata and structural locators, not authorization decisions:

```ts
type SourceStatus =
  | "catalogued" | "located" | "parsed" | "evidence_ready"
  | "unavailable" | "parse_failed";

type WorkIdentity = {
  workId: string;
  editionId: string;
  manifestVersion: string;
};

type SourceRecord = {
  identity: WorkIdentity;
  status: SourceStatus;
  assetFingerprint?: string;
};

type EvidenceLocator = {
  identity: WorkIdentity;
  unitId: string;
  locatorId: string;
  provenanceId: string;
};
```

The concrete adapter must validate these fields at runtime. Do not treat TypeScript types as input validation. Do not store extracted copyrighted passages in logs, fixtures, or documentation.

## Authorization order

1. Resolve the user's progress against the exact work, edition, and manifest.
2. Resolve candidate evidence to a verified source record and stable unit locator.
3. Reject missing, stale, cross-work, or post-progress evidence.
4. Give the generator only authorized evidence identifiers and permitted content.
5. Require each factual claim to reference authorized evidence.
6. Revalidate progress and manifest version immediately before publication.
7. On any failure, abstain without revealing the blocked fact.

A provider's own `authorized` flag is never trusted.

## Catalogue seed

Use the user-supplied catalogue as bibliographic metadata only. It includes cosmere.epub titles: El Imperio Final; El Pozo de la Ascensión; El Héroe de las Eras; Aleación de ley; Sombras de identidad; Brazales de Duelo; El metal perdido; El aliento de los dioses; Elantris; Arena blanca vols. 1–3; Trenza del mar Esmeralda; Yumi y el pintor de pesadillas; El Hombre Iluminado; Islas de la ascuaoscura; Arcanum ilimitado. The separate Roshar EPUB set is reported to include five main novels, Danzante del Filo, and Esquirla del amanecer.

These names do not establish file presence, parsing success, chapter boundaries, or passage availability. Populate edition IDs, manifests, and structural locators only from verified assets. Never invent missing chapter metadata.

## Minimum synthetic tests

- A catalogued-but-unlocated work yields no evidence.
- A located-but-unparsed asset yields no evidence.
- Unknown manifest, edition mismatch, or cross-work locator is denied.
- A passage after the reader's authorized unit is denied.
- Progress changing before publication invalidates the response.
- Evidence lacking provenance cannot support a claim.
- Denial output contains no blocked passage or spoiler-bearing explanation.
- Provider adapters cannot override policy decisions.

## Non-goals

This document does not claim that private EPUBs were accessed, parsed, or indexed. It contains no book passages or plot summaries. It specifies a boundary to implement and test.
