import { describe, expect, it } from "vitest";
import { buildHoidCuratedReadingPathCatalogue, evaluateHoidCuratedReadingPathRecommendations } from "./curatedReadingPathCatalogue";
import { projectHoidCuratedPathRecommendationsForDisplay } from "./curatedPathRecommendationDisplayProjection";
import { getDefaultHoidReaderRecommendationPreferences } from "./readerRecommendationPreferences";
import { createHoidUnitProgressCursor } from "./unitProgressCursor";
import { emptyHoidUnitProgressSnapshot, type HoidUnitProgressSnapshot } from "./unitProgressLedger";
import { buildHoidAdaptiveReadingRecommendations } from "./adaptiveReadingRecommendations";

const NOW = "2026-11-30T05:30:00.000Z";
const REPOSITORY = "Bhoa12/atlas-cosmere";
const ROOT_KEY = Object.freeze({ keyId: "hoid-test-root", publicKeyHex: "a".repeat(64) });
const TRUST_REGISTRY = Object.freeze({
  schemaVersion: 2,
  revision: 4,
  issuedAt: "2026-11-25T00:00:00.000Z",
  expiresAt: "2026-12-01T00:00:00.000Z",
  keys: Object.freeze([
    Object.freeze({
      keyId: "reviewer-key-one",
      reviewerId: "reviewer-one",
      independenceDomain: "synthetic-review-domain-one",
      algorithm: "Ed25519" as const,
      publicKeyHex: "b".repeat(64),
      status: "active" as const,
      validFrom: "2026-11-01T00:00:00.000Z",
      validUntil: "2026-12-31T00:00:00.000Z",
      revokedAt: null,
      allowedRepositoryFullNames: Object.freeze([REPOSITORY]),
    }),
    Object.freeze({
      keyId: "reviewer-key-two",
      reviewerId: "reviewer-two",
      independenceDomain: "synthetic-review-domain-two",
      algorithm: "Ed25519" as const,
      publicKeyHex: "c".repeat(64),
      status: "active" as const,
      validFrom: "2026-11-01T00:00:00.000Z",
      validUntil: "2026-12-31T00:00:00.000Z",
      revokedAt: null,
      allowedRepositoryFullNames: Object.freeze([REPOSITORY]),
    }),
  ]),
  rootSignature: Object.freeze({
    algorithm: "Ed25519" as const,
    keyId: ROOT_KEY.keyId,
    signatureHex: "d".repeat(128),
  }),
});
const VERIFIER = Object.freeze({ verify: async () => true });

function makeProgress(bookId: string, chapterNumber: number): HoidUnitProgressSnapshot {
  const cursor = createHoidUnitProgressCursor(bookId, { chapterNumber });
  if (cursor.status !== "ready") throw new Error("Synthetic progress cursor unavailable");
  return Object.freeze({
    schemaVersion: 3,
    revision: 7,
    positions: Object.freeze([
      Object.freeze({ bookId, cursor: cursor.cursor, order: 0 }),
    ]),
    updatedAt: NOW,
  });
}

function makeCatalogue() {
  const works = [
    { pathId: "path-a", stepId: "start-tfe", workId: "tfe", title: "El Imperio Final" },
    { pathId: "path-b", stepId: "start-elantris", workId: "elantris", title: "Elantris" },
    { pathId: "path-c", stepId: "start-warbreaker", workId: "warbreaker", title: "El aliento de los dioses" },
  ];
  const result = buildHoidCuratedReadingPathCatalogue({
    catalogueId: "synthetic-adaptive-paths",
    revision: 1,
    paths: works.map(work => ({
      pathId: work.pathId,
      title: "Ruta editorial sintética " + work.pathId,
      description: "Fixture técnico; no representa una recomendación narrativa real.",
      steps: [{
        stepId: work.stepId,
        workId: work.workId,
        rationale: "Motivo editorial sintético sin información de trama.",
        prerequisites: [],
        rationaleEvidence: [],
      }],
    })),
  });
  if (result.status !== "ready") throw new Error("Synthetic catalogue unavailable");
  return result.catalogue;
}

async function makeTrustedProjection(progressSnapshot: HoidUnitProgressSnapshot) {
  const catalogue = makeCatalogue();
  const attestations = Object.freeze([
    {
      schemaVersion: 1 as const,
      catalogueFingerprint: catalogue.fingerprint,
      reviewerId: "reviewer-one",
      decision: "approve" as const,
      reviewedAt: NOW,
      keyId: "reviewer-key-one",
      signatureHex: "e".repeat(128),
    },
    {
      schemaVersion: 1 as const,
      catalogueFingerprint: catalogue.fingerprint,
      reviewerId: "reviewer-two",
      decision: "approve" as const,
      reviewedAt: NOW,
      keyId: "reviewer-key-two",
      signatureHex: "f".repeat(128),
    },
  ]);
  const input = {
    catalogue,
    progressSnapshot,
    attestations,
    repositoryFullName: REPOSITORY,
    registry: TRUST_REGISTRY,
    rootKey: ROOT_KEY,
    verifier: VERIFIER,
    now: NOW,
    minimumRegistryRevision: 4,
    evidencePackages: Object.freeze([]),
    evidenceContext: Object.freeze({ schemaVersion: 1, repositoryFullName: REPOSITORY }),
  };
  const evaluation = await evaluateHoidCuratedReadingPathRecommendations(input);
  if (evaluation.status !== "ready") throw new Error("Synthetic curated path evaluation failed: " + evaluation.status);
  const projection = await projectHoidCuratedPathRecommendationsForDisplay({
    ...input,
    plan: evaluation.plan,
  });
  if (projection.status !== "ready") throw new Error("Synthetic curated path projection failed");
  return projection;
}

describe("Hoid adaptive reading recommendation composer", () => {
  it("resumes the exact currently open unit and never advances to the following chapter", () => {
    const progress = makeProgress("twok", 4);
    const result = buildHoidAdaptiveReadingRecommendations(progress);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.resumeItems).toEqual([expect.objectContaining({
      workId: "twok",
      ordinal: 4,
      chapterNumber: 4,
      action: "resume-current-unit",
    })]);
    expect(result.nextWorkItems).toEqual([]);
    expect(result.curatedPath).toEqual({ status: "not-supplied" });
  });

  it("does not invent a next work when progress is empty and no approved path is supplied", () => {
    const result = buildHoidAdaptiveReadingRecommendations(emptyHoidUnitProgressSnapshot());
    expect(result).toMatchObject({
      status: "empty",
      reason: "no-active-work-and-no-approved-path",
      resumeItems: [],
      nextWorkItems: [],
      curatedPath: { status: "not-supplied" },
    });
  });

  it("accepts only a signed path projection bound to the exact current progress fingerprint", async () => {
    const progress = emptyHoidUnitProgressSnapshot();
    const projection = await makeTrustedProjection(progress);
    const result = buildHoidAdaptiveReadingRecommendations(progress, projection);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.nextWorkItems.map(item => item.workId)).toEqual(["tfe", "elantris", "warbreaker"]);
    expect(result.nextWorkItems.every(item => item.action === "manual-reader-selection-required")).toBe(true);
    expect(result.nextWorkItems.every(item => item.rationaleAuthority === "signed-editorial-catalogue")).toBe(true);
    expect(JSON.stringify(result)).not.toContain("locatorId");
    expect(JSON.stringify(result)).not.toContain("navigationSha256");
  });

  it("reorders only already-approved next-work items using local reader preferences", async () => {
    const progress = emptyHoidUnitProgressSnapshot();
    const projection = await makeTrustedProjection(progress);
    const preferences = Object.freeze({
      ...getDefaultHoidReaderRecommendationPreferences(),
      revision: 2,
      priorityWorkIds: Object.freeze(["warbreaker"]),
      maxItems: 3 as const,
    });
    const result = buildHoidAdaptiveReadingRecommendations(progress, projection, preferences);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.nextWorkItems.map(item => item.workId)).toEqual(["warbreaker", "tfe", "elantris"]);
  });

  it("withholds a curated projection after any progress change while preserving safe resume items", async () => {
    const oldProgress = emptyHoidUnitProgressSnapshot();
    const projection = await makeTrustedProjection(oldProgress);
    const currentProgress = makeProgress("twok", 4);
    const result = buildHoidAdaptiveReadingRecommendations(currentProgress, projection);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.resumeItems.map(item => item.workId)).toEqual(["twok"]);
    expect(result.nextWorkItems).toEqual([]);
    expect(result.curatedPath).toEqual({ status: "withheld", reason: "stale-progress" });
  });

  it("preserves safe resume suggestions when the curated projection is forged", () => {
    const progress = makeProgress("twok", 4);
    const forged = Object.freeze({ status: "ready", items: Object.freeze([]) });
    const result = buildHoidAdaptiveReadingRecommendations(progress, forged);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.resumeItems).toHaveLength(1);
    expect(result.curatedPath).toEqual({ status: "withheld", reason: "stale-progress" });
  });

  it("withholds curated next-work suggestions when reader preferences are invalid", async () => {
    const progress = emptyHoidUnitProgressSnapshot();
    const projection = await makeTrustedProjection(progress);
    const invalidPreferences = Object.freeze({
      schemaVersion: 1,
      revision: 0,
      priorityWorkIds: Object.freeze(["unknown-work"]),
      deprioritizedWorkIds: Object.freeze([]),
      maxItems: 5,
    });
    const result = buildHoidAdaptiveReadingRecommendations(progress, projection, invalidPreferences);
    expect(result).toMatchObject({
      status: "empty",
      nextWorkItems: [],
      curatedPath: { status: "withheld", reason: "invalid-preferences" },
    });
  });

  it("fails closed for corrupt progress", () => {
    expect(buildHoidAdaptiveReadingRecommendations({
      schemaVersion: 3,
      revision: 1,
      positions: [{ bookId: "not-in-bibliography", completed: true }],
      updatedAt: NOW,
    })).toEqual({
      schemaVersion: 1,
      kind: "adaptive-reading-recommendations",
      status: "withheld",
      reason: "invalid-progress",
    });
  });

  it("rejects an invalid recommendation limit instead of truncating unpredictably", () => {
    const progress = makeProgress("twok", 4);
    expect(buildHoidAdaptiveReadingRecommendations(progress, undefined, undefined, {
      maxRecommendations: 0,
    })).toEqual({
      schemaVersion: 1,
      kind: "adaptive-reading-recommendations",
      status: "withheld",
      reason: "invalid-limit",
    });
  });
});
