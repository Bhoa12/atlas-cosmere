import { describe, expect, it } from "vitest";
import {
  buildHoidCuratedReadingPathCatalogue,
  buildHoidReadingPathApprovalSigningMessage,
  evaluateHoidCuratedReadingPathRecommendations,
} from "./curatedReadingPathCatalogue";
import { projectHoidCuratedPathRecommendationsForDisplay } from "./curatedPathRecommendationDisplayProjection";
import { emptyHoidUnitProgressSnapshot } from "./unitProgressLedger";
import {
  explainHoidCuratedPathRecommendationOutcome,
  projectHoidCuratedPathRecommendationScreenOutcome,
} from "./curatedPathRecommendationExplanation";
import { getDefaultHoidReaderRecommendationPreferences } from "./readerRecommendationPreferences";

const NOW = "2026-11-29T12:00:00.000Z";
const REPOSITORY = "Bhoa12/atlas-cosmere";
const ROOT_KEY = Object.freeze({
  keyId: "hoid-test-root",
  publicKeyHex: "a".repeat(64),
});
const REGISTRY = Object.freeze({
  schemaVersion: 1,
  revision: 4,
  issuedAt: "2026-11-25T00:00:00.000Z",
  expiresAt: "2026-12-01T00:00:00.000Z",
  keys: Object.freeze([
    Object.freeze({
      keyId: "reviewer-key-one",
      reviewerId: "reviewer-one",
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

function makeCatalogue(paths: readonly unknown[]) {
  const result = buildHoidCuratedReadingPathCatalogue({
    catalogueId: "synthetic-explanation-catalogue",
    revision: 1,
    paths,
  });
  if (result.status !== "ready") throw new Error("Synthetic catalogue invalid");
  return result.catalogue;
}

function makeAttestations(catalogue: ReturnType<typeof makeCatalogue>) {
  return Object.freeze([
    { reviewerId: "reviewer-one", keyId: "reviewer-key-one", signatureHex: "e".repeat(128) },
    { reviewerId: "reviewer-two", keyId: "reviewer-key-two", signatureHex: "f".repeat(128) },
  ].map(item => {
    const message = buildHoidReadingPathApprovalSigningMessage({
      repositoryFullName: REPOSITORY,
      catalogueId: catalogue.catalogueId,
      revision: catalogue.revision,
      catalogueFingerprint: catalogue.fingerprint,
      reviewerId: item.reviewerId,
      decision: "approve",
      reviewedAt: NOW,
      keyId: item.keyId,
    });
    if (!message) throw new Error("Synthetic approval message unavailable");
    return Object.freeze({
      schemaVersion: 1 as const,
      catalogueFingerprint: catalogue.fingerprint,
      reviewerId: item.reviewerId,
      decision: "approve" as const,
      reviewedAt: NOW,
      keyId: item.keyId,
      signatureHex: item.signatureHex,
    });
  }));
}

async function makeTrustedReadyPair() {
  const catalogue = makeCatalogue([{
    pathId: "synthetic-path",
    title: "Synthetic route",
    description: "Test-only route without narrative content.",
    steps: [{
      stepId: "start-tfe",
      workId: "tfe",
      rationale: "Synthetic rationale without plot information.",
      prerequisites: [],
      rationaleEvidence: [],
    }],
  }]);
  const input = {
    catalogue,
    attestations: makeAttestations(catalogue),
    repositoryFullName: REPOSITORY,
    registry: REGISTRY,
    rootKey: ROOT_KEY,
    verifier: VERIFIER,
    now: NOW,
    minimumRegistryRevision: 4,
    progressSnapshot: emptyHoidUnitProgressSnapshot(),
    evidencePackages: Object.freeze([]),
    evidenceContext: Object.freeze({
      schemaVersion: 1,
      repositoryFullName: REPOSITORY,
    }),
  };
  const evaluation = await evaluateHoidCuratedReadingPathRecommendations(input);
  if (evaluation.status !== "ready") {
    throw new Error("Synthetic route evaluation failed: " + evaluation.status);
  }
  const projection = await projectHoidCuratedPathRecommendationsForDisplay({
    ...input,
    plan: evaluation.plan,
  });
  if (projection.status !== "ready") {
    throw new Error("Synthetic trusted display projection unavailable");
  }
  return { evaluation, projection };
}

describe("Hoid spoiler-safe curated recommendation explanations", () => {
  it("announces availability only for a ready evaluation and a branded trusted projection", async () => {
    const { evaluation, projection } = await makeTrustedReadyPair();
    expect(explainHoidCuratedPathRecommendationOutcome(evaluation, projection)).toEqual({
      status: "available",
      message: "Hay rutas complementarias verificadas compatibles con tu progreso. Revísalas y elige manualmente; Hoid no iniciará otra obra por ti.",
      action: "review-recommendations",
      retryOn: "never",
    });
  });

  it("does not announce availability for a forged ready projection", () => {
    const forgedEvaluation = Object.freeze({
      status: "ready",
      plan: Object.freeze({ fingerprint: "a".repeat(64) }),
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    const forgedProjection = Object.freeze({
      status: "ready",
      items: Object.freeze([]),
    });
    expect(explainHoidCuratedPathRecommendationOutcome(
      forgedEvaluation,
      forgedProjection,
    )).toMatchObject({
      status: "unavailable",
      reason: "verification-unavailable",
    });
  });

  it("explains an unpublished catalogue without inventing a reading order", () => {
    const result = explainHoidCuratedPathRecommendationOutcome(Object.freeze({
      status: "no-curated-paths",
      catalogueFingerprint: "a".repeat(64),
      promotionAllowed: false,
      productionWritePerformed: false,
    }));
    expect(result).toMatchObject({
      status: "unavailable",
      reason: "catalogue-not-published",
      action: "continue-current-work",
      retryOn: "catalogue-change",
    });
    expect(result.message).toContain("No voy a inventar un orden de lectura");
  });

  it("collapses every no-eligible sub-reason into the same spoiler-safe explanation", () => {
    const reasons = [
      "all-paths-completed",
      "prerequisites-incomplete",
      "path-step-in-progress",
    ] as const;
    const results = reasons.map(reason => explainHoidCuratedPathRecommendationOutcome({
      status: "no-eligible-next-work",
      reason,
      catalogueFingerprint: "b".repeat(64),
      progressRevision: 7,
      promotionAllowed: false,
      productionWritePerformed: false,
    }));
    expect(results[0]).toEqual(results[1]);
    expect(results[1]).toEqual(results[2]);
    expect(results[0]).toMatchObject({
      status: "unavailable",
      reason: "no-eligible-route",
      action: "continue-current-work",
    });
    expect(JSON.stringify(results[0])).not.toContain("prerequisites-incomplete");
  });

  it("does not expose the specific reason when approval, progress or evidence verification is blocked", () => {
    const reasons = [
      "approval-required",
      "approval-rejected",
      "progress-invalid",
      "evidence-unverified",
    ] as const;
    const results = reasons.map(reason => explainHoidCuratedPathRecommendationOutcome({
      status: "blocked",
      reason,
      promotionAllowed: false,
      productionWritePerformed: false,
    }));
    expect(results.every(result => JSON.stringify(result) === JSON.stringify(results[0]))).toBe(true);
    expect(results[0]).toMatchObject({
      status: "unavailable",
      reason: "verification-unavailable",
      action: "retry-later",
    });
  });

  it("maps invalid evaluations to one generic verification explanation", () => {
    const reasons = [
      "invalid-input",
      "invalid-catalogue",
      "invalid-progress",
      "invalid-approval",
    ] as const;
    const results = reasons.map(reason => explainHoidCuratedPathRecommendationOutcome({
      status: "invalid",
      reason,
      promotionAllowed: false,
      productionWritePerformed: false,
    }));
    expect(results.every(result => JSON.stringify(result) === JSON.stringify(results[0]))).toBe(true);
  });

  it("rejects accessor-backed evaluation data without invoking getters", () => {
    let getterCalls = 0;
    const hostile = Object.create(null);
    Object.defineProperties(hostile, {
      status: { enumerable: true, get() { getterCalls += 1; return "no-curated-paths"; } },
      catalogueFingerprint: { enumerable: true, value: "c".repeat(64) },
      promotionAllowed: { enumerable: true, value: false },
      productionWritePerformed: { enumerable: true, value: false },
    });
    expect(explainHoidCuratedPathRecommendationOutcome(hostile)).toMatchObject({
      status: "unavailable",
      reason: "invalid-result",
    });
    expect(getterCalls).toBe(0);
  });

  it("rejects unexpected projection data alongside a non-ready evaluation", () => {
    expect(explainHoidCuratedPathRecommendationOutcome({
      status: "no-curated-paths",
      catalogueFingerprint: "a".repeat(64),
      promotionAllowed: false,
      productionWritePerformed: false,
    }, Object.freeze({ status: "withheld", reason: "plan-revalidation-failed" }))).toMatchObject({
      status: "unavailable",
      reason: "invalid-result",
    });
  });

  it("never exposes work IDs, route IDs, chapter references, progress fingerprints or hidden prerequisites", () => {
    const result = explainHoidCuratedPathRecommendationOutcome({
      status: "no-eligible-next-work",
      reason: "prerequisites-incomplete",
      catalogueFingerprint: "d".repeat(64),
      progressRevision: 12,
      promotionAllowed: false,
      productionWritePerformed: false,
    });
    const serialized = JSON.stringify(result);
    for (const forbidden of [
      "tfe",
      "synthetic-path",
      "chapterNumber",
      "progressFingerprint",
      "prerequisites-incomplete",
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });
});


describe("Hoid trusted screen recommendation outcome", () => {
  it("presents only the exact items from a branded projection after local ranking", async () => {
    const { projection } = await makeTrustedReadyPair();
    const outcome = projectHoidCuratedPathRecommendationScreenOutcome(
      projection,
      getDefaultHoidReaderRecommendationPreferences(),
    );
    expect(outcome.status).toBe("available");
    if (outcome.status === "available") {
      expect(outcome.message).toContain("elige manualmente");
      expect(outcome.items).toHaveLength(1);
      expect(outcome.items[0].workId).toBe("tfe");
      expect(outcome.items[0].selection).toBe("manual-reader-selection-required");
    }
  });

  it("withholds forged, serialized and structurally similar projections", async () => {
    const { projection } = await makeTrustedReadyPair();
    const forged = Object.freeze({
      status: "ready",
      items: Object.freeze([{
        key: "forged",
        pathTitle: "Forged route",
        workId: "tfe",
        workTitle: "El Imperio Final",
        whyNow: "Untrusted rationale",
        selection: "manual-reader-selection-required",
        rationaleAuthority: "signed-editorial-catalogue",
      }]),
    });
    const serialized = JSON.parse(JSON.stringify(projection));
    const results = [
      projectHoidCuratedPathRecommendationScreenOutcome(forged, getDefaultHoidReaderRecommendationPreferences()),
      projectHoidCuratedPathRecommendationScreenOutcome(serialized, getDefaultHoidReaderRecommendationPreferences()),
      projectHoidCuratedPathRecommendationScreenOutcome(null, getDefaultHoidReaderRecommendationPreferences()),
    ];
    expect(results.every(result => result.status === "unavailable")).toBe(true);
    expect(results.every(result => result.message === results[0].message)).toBe(true);
  });

  it("does not claim availability when reader preferences fail validation", async () => {
    const { projection } = await makeTrustedReadyPair();
    const outcome = projectHoidCuratedPathRecommendationScreenOutcome(
      projection,
      Object.freeze({
        schemaVersion: 1,
        revision: 0,
        priorityWorkIds: Object.freeze([]),
        deprioritizedWorkIds: Object.freeze([]),
        maxItems: 2,
      }),
    );
    expect(outcome).toEqual({
      status: "unavailable",
      message: "No puedo verificar una recomendación segura en este momento. No mostraré una ruta hasta comprobar de nuevo las evidencias y tu progreso.",
    });
  });
});
